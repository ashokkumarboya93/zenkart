ALTER TABLE accounts ADD COLUMN first_name TEXT;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN last_name TEXT;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN phone TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN marketing INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE password_credentials (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE addresses (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  details TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX addresses_account ON addresses(account_id);
--> statement-breakpoint
CREATE TABLE customer_carts (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  items TEXT NOT NULL DEFAULT '{}',
  revision TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  items TEXT NOT NULL,
  address TEXT NOT NULL,
  total_paise INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('placed', 'cancelled')),
  created_at TEXT NOT NULL,
  UNIQUE (account_id,request_id)
);
--> statement-breakpoint
CREATE INDEX orders_account ON orders(account_id,created_at);
