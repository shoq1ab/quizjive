CREATE TABLE host_history (
  profile TEXT PRIMARY KEY,
  rev INTEGER NOT NULL,
  queues TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE daily_usage (
  day_utc TEXT PRIMARY KEY,
  rooms_created INTEGER NOT NULL DEFAULT 0,
  rounds_started INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  full_rounds INTEGER NOT NULL DEFAULT 0,
  player_joins INTEGER NOT NULL DEFAULT 0,
  questions_opened INTEGER NOT NULL DEFAULT 0,
  answers INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE VIEW developer_totals AS
SELECT MIN(day_utc) AS tracking_since_utc, SUM(rooms_created) AS rooms_created,
 SUM(rounds_started) AS rounds_started, SUM(games_played) AS games_played,
 SUM(full_rounds) AS full_rounds, SUM(player_joins) AS player_joins,
 SUM(questions_opened) AS questions_opened, SUM(answers) AS answers
FROM daily_usage;
