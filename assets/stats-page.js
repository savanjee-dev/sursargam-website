(function(){
  "use strict";
  var $=function(id){return document.getElementById(id)};
  var fmt=function(n){return Number(n||0).toLocaleString("en-IN")};
  var shareId="bfvvaq3Q44EVc3vV";
  var githubReleases="https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100&page=";
  var cacheKey="sursargam-public-counts-v1";
  var cacheMs=5*60*1000;
  $("year").textContent=new Date().getFullYear();

  function show(id,value){$(id).textContent=value;}
  function readCache(){
    try{
      var item=JSON.parse(localStorage.getItem(cacheKey)||"null");
      if(item&&Date.now()-item.savedAt<cacheMs)return item;
    }catch(_){}
    return null;
  }
  function saveCache(data){
    try{localStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),data:data}));}catch(_){}
  }
  function loadVisitors(){
    return fetch("https://cloud.umami.is/api/share/"+encodeURIComponent(shareId),{cache:"no-store"})
      .then(function(r){if(!r.ok)throw Error("Share link unavailable");return r.json();})
      .then(function(share){
        if(!share||!share.websiteId||!share.token)throw Error("Share access unavailable");
        var url="https://cloud.umami.is/api/websites/"+encodeURIComponent(share.websiteId)+"/stats?startAt=0&endAt="+Date.now();
        return fetch(url,{headers:{"x-umami-share-token":share.token,"x-umami-share-context":"1"},cache:"no-store"});
      })
      .then(function(r){if(!r.ok)throw Error("Visitor statistics unavailable");return r.json();})
      .then(function(data){
        var visitors=data.visitors;
        if(visitors&&typeof visitors==="object")visitors=visitors.value;
        if(!Number.isFinite(Number(visitors)))throw Error("Visitor count missing");
        return Number(visitors);
      });
  }
  function loadApkDownloads(){
    var page=1,total=0;
    function next(){
      return fetch(githubReleases+page,{headers:{"Accept":"application/vnd.github+json"},cache:"no-store"})
        .then(function(r){if(!r.ok)throw Error("GitHub release data unavailable");return r.json();})
        .then(function(releases){
          if(!Array.isArray(releases))throw Error("Invalid GitHub release data");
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
  function render(data){
    show("visitors",fmt(data.visitors));
    show("downloads",fmt(data.downloads));
    show("updated","Updated "+new Date(data.updatedAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}));
    show("status","Visitor totals come from Umami. APK totals are the cumulative download counts for published APK assets on GitHub Releases.");
  }
  var cached=readCache();
  if(cached&&cached.data)render(cached.data);
  Promise.all([loadVisitors(),loadApkDownloads()]).then(function(values){
    var data={visitors:values[0],downloads:values[1],updatedAt:Date.now()};
    saveCache(data);
    render(data);
  }).catch(function(){
    if(!cached){
      show("visitors","Unavailable");
      show("downloads","Unavailable");
      show("status","Live statistics could not be loaded right now. Please refresh later.");
    }else{
      show("status","Showing the last saved figures. A live refresh could not be completed.");
    }
  });
})();