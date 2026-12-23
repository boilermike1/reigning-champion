-- For watching fights live and replaying them later.
ALTER TABLE champ_fights ADD COLUMN script TEXT;     -- JSON: the move for each line, and how the loser leaves
ALTER TABLE champ_fights ADD COLUMN entrance TEXT;   -- Claude's line for the challenger's arrival
ALTER TABLE champ_fights ADD COLUMN done_at INTEGER; -- unix ms when the result was saved
