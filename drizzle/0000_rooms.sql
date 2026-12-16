CREATE TABLE rooms(code TEXT PRIMARY KEY, expires INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX room_expiry ON rooms(expires);
