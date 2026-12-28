(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var shareId="bfvvaq3Q44EVc3vV";
var fmt=function(n){return Number(n||0).toLocaleString("en-IN")};
function visitors(){
 return fetch("https://cloud.umami.is/api/share/"+encodeURIComponent(shareId),{cache:"no-store"})
 .then(function(r){if(!r.ok)throw Error();return r.json()})
 .then(function(s){if(!s.websiteId||!s.token)throw Error();return fetch("https://cloud.umami.is/api/websites/"+encodeURIComponent(s.websiteId)+"/stats?startAt=0&endAt="+Date.now(),{headers:{"x-umami-share-token":s.token,"x-umami-share-context":"1"},cache:"no-store"})})
 .then(function(r){if(!r.ok)throw Error();return r.json()})
 .then(function(d){var n=d.visitors;if(n&&typeof n==="object")n=n.value;if(!Number.isFinite(Number(n)))throw Error();return Number(n)});
}
function downloads(){
 var page=1,total=0;
 function next(){return fetch("https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100&page="+page,{headers:{"Accept":"application/vnd.github+json"},cache:"no-store"})
 .then(function(r){if(!r.ok)throw Error();return r.json()})
 .then(function(rs){if(!Array.isArray(rs))throw Error();rs.forEach(function(r){if(r.draft||r.prerelease)return;(r.assets||[]).forEach(function(a){if(/\\.apk$/i.test(a.name||""))total+=Number(a.download_count||0)})});if(rs.length===100&&page<10){page++;return next()}return total})}
 return next();
}
var key="sursargam-home-counts-v1",cached=null;
try{cached=JSON.parse(localStorage.getItem(key)||"null")}catch(_){}
if(cached&&Date.now()-cached.time<300000){$("home-visitors").textContent=fmt(cached.visitors);$("home-apk-downloads").textContent=fmt(cached.downloads)}
Promise.all([visitors(),downloads()]).then(function(v){$("home-visitors").textContent=fmt(v[0]);$("home-apk-downloads").textContent=fmt(v[1]);try{localStorage.setItem(key,JSON.stringify({time:Date.now(),visitors:v[0],downloads:v[1]}))}catch(_){};var status=$("home-stats-status");if(status)status.textContent="Live totals · Updated "+new Date().toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}).catch(function(){var status=$("home-stats-status");if(status)status.textContent=cached?"Showing recently saved totals; live refresh unavailable.":"Live statistics are temporarily unavailable."});
})();