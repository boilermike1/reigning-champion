-- How a fighter usually does in Claude's matchup calls, so the odds can take part of a general edge back out.
ALTER TABLE champ_fighters ADD COLUMN edge_sum REAL NOT NULL DEFAULT 0;  -- points above or below 50, added up
ALTER TABLE champ_fighters ADD COLUMN edge_n INTEGER NOT NULL DEFAULT 0; -- fights counted
