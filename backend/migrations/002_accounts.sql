-- 002_accounts: sign-up and sign-in (docs/flow-1.md), with the Better Auth library.
-- Passwords move out of `users`: the library keeps only a scrypt hash, in accounts.password.
-- Customers now have accounts too, so an order knows who placed it.

-- 001 had a place for a hash that no code ever filled. There are no users to carry over.
ALTER TABLE users DROP COLUMN password_hash;
ALTER TABLE users DROP COLUMN email_verified_at;
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1));
ALTER TABLE users ADD COLUMN image TEXT;
ALTER TABLE users ADD COLUMN updated_at TEXT;

-- One row per signed-in browser. Signing out deletes it.
CREATE TABLE sessions (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token      TEXT    NOT NULL UNIQUE,
  expires_at TEXT    NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- How a user signs in. Now only provider_id = 'credential' (email + password hash).
-- The token columns are required by the library and stay empty.
CREATE TABLE accounts (
  id                       INTEGER PRIMARY KEY,
  user_id                  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider_id              TEXT    NOT NULL,
  account_id               TEXT    NOT NULL,
  password                 TEXT, -- scrypt hash with its own salt, never the password
  access_token             TEXT,
  refresh_token            TEXT,
  id_token                 TEXT,
  access_token_expires_at  TEXT,
  refresh_token_expires_at TEXT,
  scope                    TEXT,
  created_at               TEXT    NOT NULL,
  updated_at               TEXT    NOT NULL,
  UNIQUE (provider_id, account_id)
);
CREATE INDEX accounts_user ON accounts (user_id);

-- One-time codes of the library (email verification, password reset). Not used yet.
CREATE TABLE verifications (
  id         INTEGER PRIMARY KEY,
  identifier TEXT NOT NULL,
  value      TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX verifications_identifier ON verifications (identifier);

-- The customer who placed the order. SQLite cannot add a NOT NULL link to an existing table,
-- so the back end always fills it from the session.
ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES users (id) ON DELETE SET NULL;
CREATE INDEX orders_customer ON orders (customer_id);
