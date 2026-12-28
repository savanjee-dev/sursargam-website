(function(){
  "use strict";
  var $=function(id){return document.getElementById(id)};
  var fmt=function(n){return Number(n||0).toLocaleString("en-IN")};
  var shareId="7b346Jmhbb1Ivtuq";

  var githubReleases="https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100&page=";
  var cacheKey="sursargam-public-counts-v4";
  $( "year" ).textContent=new Date().getFullYear();

  function show(id,value){var el=$(id);if(el)el.textContent=value;}
  function readCache(){
    try{
      var item=JSON.parse(localStorage.getItem(cacheKey)||"null");
      if(item&&item.data)return item.data;
    }catch(_){}
    return {};
  }
  function saveCache(key,value){
    try{
      var data=readCache();
      data[key]=value;
      data[key+"At"]=Date.now();
      localStorage.setItem(cacheKey,JSON.stringify({data:data}));
    }catch(_){}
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
  
  function loadVisitors(){return fetchUmamiVisitors();}
  function loadApkDownloads(){
    var page=1,total=0;
    function next(){
      return fetch(githubReleases+page,{headers:{"Accept":"application/vnd.github+json"},cache:"no-store"})
        .then(function(r){if(!r.ok)throw Error("GitHub returned HTTP "+r.status);return r.json();})
        .then(function(releases){
          if(!Array.isArray(releases))throw Error("GitHub release response was invalid");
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
  function renderCached(cache){
    if(typeof cache.visitors==="number")show("visitors",fmt(cache.visitors));
    if(typeof cache.downloads==="number")show("downloads",fmt(cache.downloads));
    if(cache.visitorsAt||cache.downloadsAt){
      var latest=Math.max(cache.visitorsAt||0,cache.downloadsAt||0);
      show("updated","Last successful update "+new Date(latest).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}));
      show("status","Showing the latest saved totals while live data refreshes.");
    }
  }
  var cache=readCache();
  renderCached(cache);
  loadVisitors().then(function(value){
    saveCache("visitors",value);
    show("visitors",fmt(value));
    show("status","Website visitor count refreshed successfully. APK downloads update independently.");
  }).catch(function(error){
    show("visitors",typeof cache.visitors==="number"?fmt(cache.visitors):"Unavailable");
    show("status","Website visitor count could not refresh: "+error.message+". APK downloads are checked separately.");
  });
  loadApkDownloads().then(function(value){
    saveCache("downloads",value);
    show("downloads",fmt(value));
    show("status","APK download count refreshed successfully. Website visitors update independently.");
  }).catch(function(error){
    show("downloads",typeof cache.downloads==="number"?fmt(cache.downloads):"Unavailable");
    show("status","APK download count could not refresh: "+error.message+". Website visitors are checked separately.");
  });
})();