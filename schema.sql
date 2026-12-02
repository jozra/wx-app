CREATE TABLE IF NOT EXISTS records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wagon_no TEXT,
  location TEXT,
  revision_date TEXT,
  entry_date TEXT,
  exit_date TEXT,
  workshop TEXT,
  before_wheelsets TEXT NOT NULL,  -- JSON array of {axle, number, reason}
  after_wheelsets TEXT NOT NULL,   -- JSON array of {axle, number}
  brake_equipment TEXT NOT NULL,   -- JSON array of {item, date, comments}
  technician1 TEXT,
  technician2 TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_records_wagon ON records(wagon_no);
