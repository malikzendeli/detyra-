-- 003_flows_2_3: what flows 2 and 3 need (docs/flow-2.md, docs/flow-3.md).

-- Linking Telegram (flow 3, step 6): the owner opens t.me/<bot>?start=<code>; the code says which shop.
ALTER TABLE shops ADD COLUMN telegram_link_code TEXT;
ALTER TABLE shops ADD COLUMN telegram_link_expires_at TEXT;
CREATE UNIQUE INDEX shops_telegram_link_code ON shops (telegram_link_code) WHERE telegram_link_code IS NOT NULL;

-- The 10-minute check for rule 5 (24 h reminder, 72 h automatic cancel) looks for old 'new' orders.
CREATE INDEX orders_status_created ON orders (status, created_at);
