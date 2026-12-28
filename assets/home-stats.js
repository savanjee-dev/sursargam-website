(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var shareId="7b346Jmhbb1Ivtuq";

var fmt=function(n){return Number(n||0).toLocaleString("en-IN")};
function setDownloads(n){
 var nodes=document.querySelectorAll("#home-apk-downloads,#home-hero-apk-downloads");
 nodes.forEach(function(node){node.textContent=fmt(n)});
}
function cacheDownloads(n){
 cached.downloads=n;
 try{localStorage.setItem(key,JSON.stringify(cached))}catch(_){}
}

function fetchUmamiVisitors(){
 var regions=["us","eu"],lastError;
 function tryRegion(index){
  if(index>=regions.length)return Promise.reject(lastError||Error("Umami visitor service unavailable"));
  var api="https://cloud.umami.is/analytics/"+regions[index]+"/api";
  return fetch(api+"/share/"+encodeURIComponent(shareId),{headers:{"Accept":"application/json"},cache:"no-store"})
   .then(function(r){if(!r.ok)throw Error("Umami "+regions[index]+" share HTTP "+r.status);return r.json()})
   .then(function(share){
    var websiteId=share&&(share.websiteId||share.entityId),token=share&&share.token;
    if(!websiteId||!token)throw Error("Umami public share details missing");
    return fetch(api+"/websites/"+encodeURIComponent(websiteId)+"/stats?startAt=0&endAt="+Date.now(),{headers:{"Accept":"application/json","x-umami-share-token":token,"x-umami-share-context":"1"},cache:"no-store"});
   })
   .then(function(r){if(!r.ok)throw Error("Umami "+regions[index]+" visitor stats HTTP "+r.status);return r.json()})
   .then(function(data){
    var n=data&&data.visitors;
    if(n&&typeof n==="object")n=n.value;
    if(n===undefined||n===null||!Number.isFinite(Number(n)))throw Error("Umami visitor total missing");
    return Number(n);
   })
   .catch(function(error){lastError=error;return tryRegion(index+1)});
 }
 return tryRegion(0);
}
function visitors(){return fetchUmamiVisitors();}
function downloads(){
 var page=1,total=0;
 function next(){
  return fetch("https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100&page="+page,{headers:{"Accept":"application/vnd.github+json"},cache:"no-store"})
  .then(function(r){if(!r.ok)throw Error("GitHub releases HTTP "+r.status);return r.json()})
  .then(function(rs){
   if(!Array.isArray(rs))throw Error("GitHub release data invalid");
   rs.forEach(function(r){if(r.draft||r.prerelease)return;(r.assets||[]).forEach(function(a){if(/\.apk$/i.test(a.name||""))total+=Number(a.download_count||0)})});
   if(rs.length===100&&page<10){page++;return next()}return total
  })
 }
 return next();
}
var key="sursargam-home-counts-v4",cached={};
try{cached=JSON.parse(localStorage.getItem(key)||"{}")}catch(_){}
if(typeof cached.visitors==="number")$("home-visitors").textContent=fmt(cached.visitors);
if(typeof cached.downloads==="number")setDownloads(cached.downloads);
var status=$("home-stats-status"),success=[];
function updateStatus(){if(status)status.textContent=success.length?"Live totals · "+success.join(" and ")+" refreshed "+new Date().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"Refreshing visitor and APK totals independently."}
visitors().then(function(n){$("home-visitors").textContent=fmt(n);cached.visitors=n;try{localStorage.setItem(key,JSON.stringify(cached))}catch(_){}success.push("website visitors");updateStatus()}).catch(function(){if(status)status.textContent="Website visitor count unavailable; APK downloads are checked separately."});
downloads().then(function(n){setDownloads(n);cacheDownloads(n);success.push("APK downloads");updateStatus()}).catch(function(){if(status)status.textContent="APK download count unavailable; website visitors are checked separately."});
window.setInterval(function(){if(document.hidden)return;downloads().then(function(n){setDownloads(n);cacheDownloads(n)}).catch(function(){})},300000);
})();