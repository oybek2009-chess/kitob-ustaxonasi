CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  title TEXT, author TEXT, genre TEXT, lang TEXT,
  annotation TEXT, tagline TEXT,
  cover TEXT,
  body TEXT,
  words INTEGER DEFAULT 0,
  chapters INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  reports INTEGER DEFAULT 0,
  hidden INTEGER DEFAULT 0,
  created INTEGER, updated INTEGER
);
CREATE INDEX IF NOT EXISTS books_new ON books(hidden, created DESC);
CREATE INDEX IF NOT EXISTS books_top ON books(hidden, likes DESC);
CREATE TABLE IF NOT EXISTS likes (book TEXT, who TEXT, PRIMARY KEY (book, who));
CREATE TABLE IF NOT EXISTS reports (book TEXT, who TEXT, PRIMARY KEY (book, who));
ALTER TABLE books ADD COLUMN look TEXT;
