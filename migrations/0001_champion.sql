-- Reigning Champion: every fighter ever entered, every fight, and each spell as champion.
CREATE TABLE champ_fighters (
  id          TEXT PRIMARY KEY,             -- random UUID
  key         TEXT NOT NULL UNIQUE,         -- simplified name, so "the moon" and "The Moon!" are one fighter
  name        TEXT NOT NULL,                -- display name, written by Claude from what the visitor typed
  look        TEXT NOT NULL,                -- description sent to Gemini
  strength    INTEGER NOT NULL,
  cunning     INTEGER NOT NULL,
  chaos       INTEGER NOT NULL,
  art         TEXT,                         -- emoji stand-in (JSON, chosen by Claude), shown until the drawing is ready
  image_key   TEXT,                         -- R2 key; NULL = shown as its name in lights
  image_type  TEXT,
  no_drawing  INTEGER NOT NULL DEFAULT 0,   -- 1 = Gemini refused or the picture failed the check; don't retry
  removed     INTEGER NOT NULL DEFAULT 0,   -- 1 = taken down on /admin
  created_at  INTEGER NOT NULL              -- unix ms
);

CREATE TABLE champ_reigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  fighter_id  TEXT NOT NULL REFERENCES champ_fighters(id),
  started_at  INTEGER NOT NULL,
  ended_at    INTEGER,                      -- NULL = the current champion
  ended_by    TEXT REFERENCES champ_fighters(id),
  wins        INTEGER NOT NULL DEFAULT 0    -- includes the win that took the title
);
CREATE UNIQUE INDEX champ_reigns_current ON champ_reigns (ended_at IS NULL) WHERE ended_at IS NULL;

CREATE TABLE champ_fights (
  id            TEXT PRIMARY KEY,           -- random UUID
  created_at    INTEGER NOT NULL,
  visitor       TEXT NOT NULL,              -- salted hash of the IP, never the IP itself
  input         TEXT NOT NULL,              -- what the visitor typed
  status        TEXT NOT NULL,              -- screening | entered | fighting | done | blocked | repeat | error
  category      TEXT,                       -- screening category
  reason        TEXT,                       -- shown to the visitor when blocked
  challenger_id TEXT REFERENCES champ_fighters(id),
  champion_id   TEXT REFERENCES champ_fighters(id),
  reign_id      INTEGER REFERENCES champ_reigns(id),
  winner        TEXT,                       -- champion | challenger
  chance        INTEGER,                    -- the champion's percent chance, after tiredness
  lines         TEXT,                       -- JSON array: the referee's call
  note          TEXT,                       -- drawing check or error, for /admin
  cost_usd      REAL NOT NULL DEFAULT 0,
  ms            INTEGER
);
CREATE INDEX champ_fights_created ON champ_fights (created_at);
CREATE INDEX champ_fights_visitor ON champ_fights (visitor, created_at);
CREATE INDEX champ_fights_reign ON champ_fights (reign_id, challenger_id);

-- The first champion. `npm run seed:local` / `seed:remote` uploads its drawing to R2 under this key.
INSERT INTO champ_fighters (id, key, name, look, strength, cunning, chaos, image_key, image_type, created_at)
VALUES ('60053000-0000-4000-8000-000000000001', 'goose with a jetpack', 'Goose with a jetpack',
  'A white goose in mid-honk wearing a battered chrome jetpack with orange straps, wings half open, small flames coming from the nozzles.',
  58, 74, 99, 'champion/goose.jpg', 'image/jpeg', 1798000000000);
INSERT INTO champ_reigns (fighter_id, started_at, wins) VALUES ('60053000-0000-4000-8000-000000000001', 1798000000000, 0);
