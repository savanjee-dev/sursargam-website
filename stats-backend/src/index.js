const CORS = {
  "Access-Control-Allow-Origin": "https://savanjee-dev.github.io",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
};
function monthInIndia(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return values.year + "-" + values.month;
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
async function hashVisitor(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function getStats(db) {
  const month = monthInIndia();
  const queries = [
    db.prepare("SELECT COUNT(*) AS count FROM visitors WHERE month = ?").bind(month).first(),
    db.prepare("SELECT COUNT(*) AS count FROM website_downloads WHERE month = ?").bind(month).first(),
    db.prepare("SELECT COALESCE(SUM(delta),0) AS count FROM github_download_deltas WHERE month = ?").bind(month).first(),
    db.prepare("SELECT COUNT(DISTINCT visitor_hash) AS count FROM visitors").first(),
    db.prepare("SELECT COUNT(*) AS count FROM website_downloads").first(),
    db.prepare("SELECT COALESCE(SUM(download_count),0) AS count FROM github_assets").first(),
    db.prepare("SELECT month, COUNT(*) AS count FROM visitors GROUP BY month").all(),
    db.prepare("SELECT month, COUNT(*) AS count FROM website_downloads GROUP BY month").all(),
    db.prepare("SELECT month, COALESCE(SUM(delta),0) AS count FROM github_download_deltas GROUP BY month").all(),
    db.prepare("SELECT release_tag, COALESCE(SUM(download_count),0) AS count FROM github_assets GROUP BY release_tag ORDER BY count DESC").all(),
    db.prepare("SELECT value FROM stats_meta WHERE key='last_github_sync'").first()
  ];
  const [mv, ms, mg, av, as, ag, hv, hs, hg, releases, meta] = await Promise.all(queries);
  const map = new Map();
  for (const [result, key] of [[hv, "visitors"], [hs, "websiteDownloads"], [hg, "githubDownloads"]]) {
    for (const row of result.results || []) {
      const item = map.get(row.month) || { month: row.month, visitors: 0, websiteDownloads: 0, githubDownloads: 0 };
      item[key] = row.count || 0;
      map.set(row.month, item);
    }
  }
  const [yearPart, monthPart] = month.split("-").map(Number);
  const previousMonth = monthInIndia(new Date(Date.UTC(yearPart, monthPart - 2, 15, 12)));
  if (!map.has(month)) map.set(month, { month, visitors: 0, websiteDownloads: 0, githubDownloads: 0 });
  const history = [...map.keys()].sort().map((key) => map.get(key));
  const previous = map.get(previousMonth) || null;
  const current = map.get(month);
  const growth = (field) => previous && previous[field] ? Math.round(((current[field] - previous[field]) / previous[field]) * 1000) / 10 : null;
  return {
    currentMonth: month,
    timezone: "Asia/Kolkata",
    monthly: { visitors: mv?.count || 0, websiteDownloads: ms?.count || 0, githubDownloads: mg?.count || 0 },
    totals: { uniqueVisitors: av?.count || 0, websiteDownloadRequests: as?.count || 0, githubDownloads: ag?.count || 0 },
    growth: { visitors: growth("visitors"), websiteDownloads: growth("websiteDownloads"), githubDownloads: growth("githubDownloads") },
    history,
    releases: (releases.results || []).map((r) => ({ tag: r.release_tag || "Untitled release", downloads: r.count || 0 })),
    updatedAt: meta?.value || null
  };
}
async function collectGithub(env) {
  const headers = { "Accept": "application/vnd.github+json", "User-Agent": "SurSargam-Website-Statistics" };
  if (env.GITHUB_TOKEN) headers.Authorization = "Bearer " + env.GITHUB_TOKEN;
  const response = await fetch("https://api.github.com/repos/savanjee-dev/Sargam/releases?per_page=100", { headers });
  if (!response.ok) throw new Error("GitHub Releases API returned " + response.status);
  const releases = await response.json();
  const now = new Date().toISOString();
  const month = monthInIndia();
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    for (const asset of release.assets || []) {
      if (!asset.name || !asset.name.toLowerCase().endsWith(".apk")) continue;
      const previous = await env.DB.prepare("SELECT download_count FROM github_assets WHERE asset_id=?").bind(asset.id).first();
      const oldCount = previous ? Number(previous.download_count) : Number(asset.download_count || 0);
      const newCount = Number(asset.download_count || 0);
      const delta = previous && newCount > oldCount ? newCount - oldCount : 0;
      await env.DB.prepare("INSERT INTO github_assets (asset_id,release_tag,asset_name,download_count,last_seen_at) VALUES (?,?,?,?,?) ON CONFLICT(asset_id) DO UPDATE SET release_tag=excluded.release_tag,asset_name=excluded.asset_name,download_count=excluded.download_count,last_seen_at=excluded.last_seen_at")
        .bind(asset.id, release.tag_name || release.name || "Release", asset.name || "Asset", newCount, now).run();
      if (delta > 0) {
        await env.DB.prepare("INSERT INTO github_download_deltas (asset_id,release_tag,asset_name,month,delta,observed_at) VALUES (?,?,?,?,?,?)")
          .bind(asset.id, release.tag_name || release.name || "Release", asset.name || "Asset", month, delta, now).run();
      }
    }
  }
  await env.DB.prepare("INSERT INTO stats_meta (key,value) VALUES ('last_github_sync',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(now).run();
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const origin = request.headers.get("Origin");
    if (origin && origin !== "https://savanjee-dev.github.io") return json({ error: "Origin not allowed" }, 403);
    if (url.pathname === "/api/visit" && request.method === "POST") {
      if (!env.DB) return json({ error: "Statistics storage is unavailable" }, 503);
      const agent = request.headers.get("User-Agent") || "";
      if (/bot|crawler|spider|slurp|preview|headless/i.test(agent)) return json({ ok: true, counted: false });
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
      if (typeof body.visitorId !== "string" || body.visitorId.length < 12 || body.visitorId.length > 100) return json({ error: "Invalid visitor identifier" }, 400);
      const visitorHash = await hashVisitor(body.visitorId);
      await env.DB.prepare("INSERT OR IGNORE INTO visitors (visitor_hash,month,first_seen_at) VALUES (?,?,?)")
        .bind(visitorHash, monthInIndia(), new Date().toISOString()).run();
      return json({ ok: true });
    }
    if (url.pathname === "/api/stats" && request.method === "GET") {
      if (!env.DB) return json({ error: "Statistics storage is unavailable" }, 503);
      try { return json(await getStats(env.DB)); } catch { return json({ error: "Statistics could not be loaded" }, 503); }
    }
    if (url.pathname === "/download" && request.method === "GET") {
      if (!env.DB) return new Response("Statistics storage is unavailable", { status: 503 });
      const target = url.searchParams.get("url");
      if (!target) return new Response("Missing download URL", { status: 400 });
      let destination;
      try { destination = new URL(target); } catch { return new Response("Invalid download URL", { status: 400 }); }
      if (destination.hostname !== "github.com" || !destination.pathname.startsWith("/savanjee-dev/Sargam/releases/download/") || !destination.pathname.toLowerCase().endsWith(".apk")) {
        return new Response("Download destination is not allowed", { status: 400 });
      }
      await env.DB.prepare("INSERT INTO website_downloads (month,requested_at,release_tag,asset_name) VALUES (?,?,?,?)")
        .bind(monthInIndia(), new Date().toISOString(), url.searchParams.get("tag") || "Unknown", url.searchParams.get("asset") || "SurSargam.apk").run();
      return Response.redirect(destination.toString(), 302);
    }
    return json({ error: "Not found" }, 404);
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(collectGithub(env));
  }
};