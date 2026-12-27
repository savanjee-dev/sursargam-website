CREATE TABLE IF NOT EXISTS visitors (
  visitor_hash TEXT NOT NULL,
  month TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  PRIMARY KEY (visitor_hash, month)
);
CREATE INDEX IF NOT EXISTS idx_visitors_month ON visitors(month);
CREATE TABLE IF NOT EXISTS website_downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,
  requested_at TEXT NOT NULL,
  release_tag TEXT NOT NULL,
  asset_name TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_website_downloads_month ON website_downloads(month);
CREATE TABLE IF NOT EXISTS github_assets (
  asset_id INTEGER PRIMARY KEY,
  release_tag TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  download_count INTEGER NOT NULL DEFAULT 0,
  last_seen_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS github_download_deltas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  release_tag TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  month TEXT NOT NULL,
  delta INTEGER NOT NULL,
  observed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_github_deltas_month ON github_download_deltas(month);
CREATE INDEX IF NOT EXISTS idx_github_deltas_release ON github_download_deltas(release_tag);
CREATE TABLE IF NOT EXISTS stats_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);