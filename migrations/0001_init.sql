CREATE TABLE properties (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE leads (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE hits (bucket TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX hits_bucket_ts ON hits (bucket, ts);
