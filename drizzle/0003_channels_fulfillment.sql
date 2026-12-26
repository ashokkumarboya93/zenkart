ALTER TABLE accounts ADD COLUMN whatsapp INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN fulfillment TEXT NOT NULL DEFAULT 'Confirmed';
