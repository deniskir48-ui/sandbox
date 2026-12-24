CREATE TABLE IF NOT EXISTS lights (person TEXT NOT NULL, visitor TEXT NOT NULL, address TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (person, visitor)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS lights_at ON lights (at, person);
CREATE INDEX IF NOT EXISTS lights_address ON lights (person, address, at);
CREATE TABLE IF NOT EXISTS reports (word INTEGER NOT NULL, address TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (word, address)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS words (id INTEGER PRIMARY KEY, person TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, visitor TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS words_person ON words (person, status, at);
CREATE INDEX IF NOT EXISTS words_visitor ON words (visitor, at);
CREATE TABLE IF NOT EXISTS asks (key TEXT NOT NULL, name TEXT NOT NULL, visitor TEXT NOT NULL, address TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (key, visitor)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS asks_address ON asks (address, at);
