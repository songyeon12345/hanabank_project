CREATE TABLE stories (
  id TEXT PRIMARY KEY NOT NULL,
  author TEXT,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 36),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 500),
  category TEXT NOT NULL CHECK(category IN ('amount','saving','spending','holiday','friend','other')),
  avatar INTEGER NOT NULL CHECK(avatar BETWEEN 0 AND 7),
  created_at TEXT NOT NULL,
  edited_at TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  initial_hearts INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE hearts (
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  visitor TEXT NOT NULL,
  revision INTEGER NOT NULL,
  PRIMARY KEY(story_id,visitor)
);
--> statement-breakpoint
CREATE TABLE board_changes (
  slot INTEGER PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL,
  minute INTEGER NOT NULL DEFAULT 0,
  writes INTEGER NOT NULL DEFAULT 0
);
