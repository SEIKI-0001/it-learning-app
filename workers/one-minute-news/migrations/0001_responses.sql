-- 読者1人の回答を1行で持つ。IPアドレス・氏名・会社名は保存しない。
CREATE TABLE responses (
  rid TEXT PRIMARY KEY,
  industry TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  worry TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  concern TEXT NOT NULL DEFAULT '',
  reasons TEXT NOT NULL DEFAULT '[]',
  opened TEXT NOT NULL DEFAULT '[]',
  answers TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX responses_updated_at ON responses (updated_at);
