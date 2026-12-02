CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  public_key BLOB NOT NULL,
  counter INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions (expires_at);
--> statement-breakpoint
CREATE TABLE account_challenges (
  token_hash TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  challenge TEXT NOT NULL,
  account_id TEXT,
  name TEXT,
  email TEXT,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX challenges_expiry ON account_challenges (expires_at);
--> statement-breakpoint
CREATE TABLE account_limits (
  key TEXT PRIMARY KEY NOT NULL,
  bucket INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX limits_bucket ON account_limits (bucket);
