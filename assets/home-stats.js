(function(){
"use strict";
var key="sursargam-apk-downloads-v6";
var lastVerifiedTotal=78;
var fmt=function(n){return Number(n||0).toLocaleString("en-IN")};
function setDownloads(n){
 document.querySelectorAll("#home-apk-downloads,#home-hero-apk-downloads").forEach(function(node){
  node.textContent=fmt(n);
 });
}
function readCache(){
 setDownloads(lastVerifiedTotal);
 try{
  var saved=JSON.parse(localStorage.getItem(key)||"null");
  if(saved&&Number.isFinite(Number(saved.downloads)))setDownloads(Number(saved.downloads));
 }catch(_){}
}
function saveCache(n){
 try{localStorage.setItem(key,JSON.stringify({downloads:n,updatedAt:Date.now()}))}catch(_){}
}
function fetchDownloads(){
 var page=1,total=0;
 function next(){
  return fetch("https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100&page="+page,{
   headers:{"Accept":"application/vnd.github+json"},
   cache:"no-store"
  }).then(function(response){
   if(!response.ok)throw Error("GitHub release count request failed: "+response.status);
   return response.json();
  }).then(function(releases){
   if(!Array.isArray(releases))throw Error("Unexpected GitHub release response");
   releases.forEach(function(release){
    if(release.draft||release.prerelease)return;
    (release.assets||[]).forEach(function(asset){
     if(/\.apk$/i.test(asset.name||""))total+=Number(asset.download_count||0);
    });
   });
   if(releases.length===100&&page<10){page++;return next();}
   return total;
  });
 }
 return next();
}
function refresh(){
 fetchDownloads().then(function(total){
  setDownloads(total);
  saveCache(total);
 }).catch(function(error){
  console.warn("SurSargam APK download count could not be refreshed.",error);
 });
}
readCache();
refresh();
window.setInterval(function(){
 if(!document.hidden)refresh();
},300000);
})();