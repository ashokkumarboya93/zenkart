CREATE TABLE customer_wishlist (
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  PRIMARY KEY (account_id, product_id)
);
