CREATE TABLE IF NOT EXISTS words (
  "gameNumber" integer PRIMARY KEY CHECK ("gameNumber" > 0),
  word text NOT NULL CHECK (word ~ '^[A-Z]{5}$'),
  "gamesWon" integer NOT NULL DEFAULT 0,
  "gamesLost" integer NOT NULL DEFAULT 0,
  "avgScore" double precision NOT NULL DEFAULT 0
);

ALTER TABLE words ADD COLUMN IF NOT EXISTS automatic boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS games (
  did text NOT NULL,
  "gameNumber" integer REFERENCES words,
  "targetWord" text NOT NULL,
  guesses jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL CHECK (status IN ('Playing','Won','Lost')),
  "scoreHash" text,
  "syncedToAtproto" boolean NOT NULL DEFAULT false,
  "completedAt" timestamptz,
  PRIMARY KEY (did, "gameNumber")
);

CREATE TABLE IF NOT EXISTS players (
  did text PRIMARY KEY,
  handle text,
  "displayName" text,
  "gamesWon" integer NOT NULL,
  "gamesLost" integer NOT NULL,
  "avgScore" double precision NOT NULL,
  "currentStreak" integer NOT NULL,
  "maxStreak" integer NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shared_games (
  "shareCode" text PRIMARY KEY,
  "creatorDid" text NOT NULL,
  "targetWord" text NOT NULL,
  title text,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shared_creator ON shared_games ("creatorDid", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS shared_plays (
  "shareCode" text REFERENCES shared_games,
  did text NOT NULL,
  guesses jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL CHECK (status IN ('Playing','Won','Lost')),
  "completedAt" timestamptz,
  PRIMARY KEY ("shareCode", did)
);
