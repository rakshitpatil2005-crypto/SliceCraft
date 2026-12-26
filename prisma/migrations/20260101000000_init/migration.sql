-- SliceCraft initial schema (PostgreSQL / Neon)
-- Applied by `npm run db:migrate` (scripts/migrate.ts) or `prisma migrate deploy`.

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  password_hash   TEXT NOT NULL,
  phone           TEXT,
  role            TEXT NOT NULL DEFAULT 'CUSTOMER',
  loyalty_points  INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);

CREATE TABLE IF NOT EXISTS addresses (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  label       TEXT NOT NULL DEFAULT 'Home',
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  house       TEXT NOT NULL,
  street      TEXT NOT NULL,
  area        TEXT NOT NULL,
  city        TEXT NOT NULL,
  pincode     TEXT NOT NULL,
  landmark    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS addresses_user_idx ON addresses (user_id);

CREATE TABLE IF NOT EXISTS menu_items (
  id           TEXT PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  category     TEXT NOT NULL,
  base_price   INTEGER NOT NULL,
  image        TEXT NOT NULL,
  accent       TEXT NOT NULL DEFAULT 'brand',
  veg          BOOLEAN NOT NULL DEFAULT true,
  spicy        INTEGER NOT NULL DEFAULT 0,
  tags         TEXT[] NOT NULL DEFAULT '{}',
  available    BOOLEAN NOT NULL DEFAULT true,
  stock        INTEGER NOT NULL DEFAULT 50,
  calories     INTEGER NOT NULL DEFAULT 0,
  rating       NUMERIC(2,1) NOT NULL DEFAULT 4.5,
  rating_count INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS menu_items_category_idx ON menu_items (category);

CREATE TABLE IF NOT EXISTS toppings (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  type       TEXT NOT NULL,
  price      INTEGER NOT NULL,
  stock      INTEGER NOT NULL DEFAULT 100,
  available  BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS coupons (
  code         TEXT PRIMARY KEY,
  description  TEXT NOT NULL,
  type         TEXT NOT NULL,
  value        INTEGER NOT NULL,
  min_subtotal INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER,
  active       BOOLEAN NOT NULL DEFAULT true,
  expires_at   TIMESTAMPTZ,
  usage_limit  INTEGER NOT NULL DEFAULT 0,
  used_count   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id                TEXT PRIMARY KEY,
  code              TEXT NOT NULL UNIQUE,
  user_id           TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status            TEXT NOT NULL DEFAULT 'PLACED',
  fulfilment        TEXT NOT NULL DEFAULT 'DELIVERY',
  slot              TEXT NOT NULL,
  address_id        TEXT,
  address_snapshot  JSONB,
  subtotal          INTEGER NOT NULL,
  discount          INTEGER NOT NULL DEFAULT 0,
  tax               INTEGER NOT NULL DEFAULT 0,
  delivery_fee      INTEGER NOT NULL DEFAULT 0,
  total             INTEGER NOT NULL,
  points_redeemed   INTEGER NOT NULL DEFAULT 0,
  points_earned     INTEGER NOT NULL DEFAULT 0,
  coupon_code       TEXT,
  payment_method    TEXT NOT NULL,
  payment_status    TEXT NOT NULL DEFAULT 'PENDING',
  payment_ref       TEXT,
  razorpay_order_id TEXT,
  rating            INTEGER,
  review            TEXT,
  delivery_pin      TEXT NOT NULL,
  rider_id          TEXT,
  rider_name        TEXT,
  notes             TEXT,
  idempotency_key   TEXT UNIQUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
CREATE INDEX IF NOT EXISTS orders_rider_idx ON orders (rider_id);

CREATE TABLE IF NOT EXISTS order_items (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL,
  name         TEXT NOT NULL,
  image        TEXT NOT NULL,
  category     TEXT NOT NULL,
  quantity     INTEGER NOT NULL,
  unit_price   INTEGER NOT NULL,
  line_total   INTEGER NOT NULL,
  size_id      TEXT,
  crust_id     TEXT,
  half_name    TEXT,
  half_of_item_id TEXT,
  toppings     JSONB NOT NULL DEFAULT '[]',
  note         TEXT
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_menu_idx ON order_items (menu_item_id);

CREATE TABLE IF NOT EXISTS order_events (
  id         TEXT PRIMARY KEY,
  order_id   TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_role TEXT NOT NULL DEFAULT 'SYSTEM',
  note       TEXT
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events (order_id, at);

CREATE TABLE IF NOT EXISTS payments (
  id                  TEXT PRIMARY KEY,
  order_id            TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  provider            TEXT NOT NULL,
  provider_order_id   TEXT,
  provider_payment_id TEXT NOT NULL UNIQUE,
  signature           TEXT,
  amount              INTEGER NOT NULL,
  status              TEXT NOT NULL,
  method              TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON payments (order_id);

CREATE TABLE IF NOT EXISTS favorites (
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, menu_item_id)
);

CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  delta      INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  order_id   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_ledger (
  id           TEXT PRIMARY KEY,
  menu_item_id TEXT,
  topping_id   TEXT,
  delta        INTEGER NOT NULL,
  reason       TEXT NOT NULL,
  order_id     TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_ledger_created_idx ON stock_ledger (created_at DESC);
