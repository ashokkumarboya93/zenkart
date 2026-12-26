ALTER TABLE accounts ADD COLUMN customerId TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX accounts_customer_id ON accounts(customerId);
--> statement-breakpoint
CREATE TABLE customer_numbers (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE
);
