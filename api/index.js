/**
 * GENERATED FILE — do not edit by hand.
 *
 * `npm run build:api` bundles server/vercel.ts into this CommonJS file, which is
 * the function Vercel runs (see vercel.json → functions / rewrites). It is
 * committed so the function file exists in the repository itself.
 * Source of truth: server/vercel.ts
 */
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/vercel.ts
var vercel_exports = {};
__export(vercel_exports, {
  default: () => handler
});
module.exports = __toCommonJS(vercel_exports);

// server/app.ts
var import_express8 = __toESM(require("express"));
var import_cookie_parser = __toESM(require("cookie-parser"));

// server/env.ts
var import_node_crypto = require("node:crypto");
var read = (key) => {
  const value = process.env[key];
  if (value === void 0) return void 0;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : void 0;
};
var nodeEnv = process.env.NODE_ENV ?? "development";
var isProd = nodeEnv === "production";
var generatedSecret = (0, import_node_crypto.randomBytes)(32).toString("hex");
var jwtSecret = read("JWT_SECRET") ?? generatedSecret;
var razorpayKeyId = read("RAZORPAY_KEY_ID");
var razorpayKeySecret = read("RAZORPAY_KEY_SECRET");
var razorpayWebhookSecret = read("RAZORPAY_WEBHOOK_SECRET");
var forceSimulator = read("FORCE_PAYMENT_SIMULATOR") === "true";
var razorpayConfigured = Boolean(razorpayKeyId && razorpayKeySecret) && !forceSimulator;
var env = {
  nodeEnv,
  isProd,
  port: Number(read("PORT") ?? 3001),
  jwtSecret,
  /** False when JWT_SECRET is missing in production — auth endpoints then fail closed. */
  authConfigured: Boolean(read("JWT_SECRET")) || !isProd,
  cookieName: "slice_session",
  sessionDays: Number(read("SESSION_DAYS") ?? 7),
  razorpayKeyId: razorpayKeyId ?? null,
  razorpayKeySecret: razorpayKeySecret ?? null,
  razorpayWebhookSecret: razorpayWebhookSecret ?? null,
  razorpayConfigured,
  /** `simulator` renders the clearly-labelled payment simulator in the UI. */
  paymentsMode: razorpayConfigured ? "razorpay" : "simulator",
  corsOrigin: read("CLIENT_ORIGIN") ?? null,
  /**
   * Opt-in in production: explicitly SEED_ON_START=true, which also requires the
   * private staff passwords (see server/seedCredentials.ts). Development keeps the
   * historical default of seeding.
   */
  enableDemoSeed: read("SEED_ON_START") === "true" || !isProd && read("SEED_ON_START") !== "false",
  isTest: nodeEnv === "test"
};
if (isProd && env.enableDemoSeed) {
  const required = ["SEED_KITCHEN_PASSWORD", "SEED_RIDER_PASSWORD", "SEED_ADMIN_PASSWORD"].filter((key) => !read(key));
  console.error(
    required.length ? `[slicecraft] SEED_ON_START is enabled in production but ${required.join(", ")} ${required.length === 1 ? "is" : "are"} missing. Seeding staff accounts will fail until they are set.` : "[slicecraft] SEED_ON_START is enabled in production. Only the customer demo login is public; staff passwords come from the environment."
  );
}
if (isProd && !read("JWT_SECRET")) {
  console.error(
    "[slicecraft] JWT_SECRET is missing in production. Auth endpoints will return 503 until it is set."
  );
}

// server/http.ts
var import_zod = require("zod");

// server/store/types.ts
var InsufficientStockError = class extends Error {
  details;
  constructor(details) {
    super("Some items just sold out \u2014 please adjust your cart");
    this.name = "InsufficientStockError";
    this.details = details;
  }
};
var DuplicateOrderError = class extends Error {
  existingOrderId;
  constructor(existingOrderId) {
    super("This order was already created");
    this.name = "DuplicateOrderError";
    this.existingOrderId = existingOrderId;
  }
};

// server/logger.ts
var enabled = (level) => {
  if (process.env.NODE_ENV === "test") return level === "error";
  if (process.env.LOG_LEVEL === "silent") return false;
  if (process.env.LOG_LEVEL === "debug") return true;
  return level !== "debug";
};
var write = (level, message, meta) => {
  if (!enabled(level)) return;
  const line = {
    level,
    at: (/* @__PURE__ */ new Date()).toISOString(),
    message,
    ...meta !== void 0 ? { meta } : {}
  };
  const text = JSON.stringify(line);
  if (level === "error") console.error(text);
  else if (level === "warn") console.warn(text);
  else console.log(text);
};
var logger = {
  info: (message, meta) => write("info", message, meta),
  warn: (message, meta) => write("warn", message, meta),
  error: (message, meta) => write("error", message, meta),
  debug: (message, meta) => write("debug", message, meta)
};

// server/http.ts
var HttpError = class extends Error {
  status;
  code;
  details;
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
};
var unauthorized = (message = "Please sign in to continue") => new HttpError(401, "UNAUTHORIZED", message);
var forbidden = (message = "You do not have access to this resource") => new HttpError(403, "FORBIDDEN", message);
var notFound = (message = "Not found") => new HttpError(404, "NOT_FOUND", message);
var conflict = (message, details) => new HttpError(409, "CONFLICT", message, details);
var unprocessable = (message, details) => new HttpError(422, "UNPROCESSABLE", message, details);
var tooManyRequests = (message) => new HttpError(429, "RATE_LIMITED", message);
var serviceUnavailable = (message) => new HttpError(503, "UNAVAILABLE", message);
var asyncHandler = (handler2) => (req, res, next) => {
  Promise.resolve(handler2(req, res, next)).catch(next);
};
function parse(schema, data) {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof import_zod.ZodError) {
      throw unprocessable(
        error.issues[0]?.message ?? "Please check the highlighted fields",
        error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
      );
    }
    throw error;
  }
}
function errorHandler(error, _req, res, _next) {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details }
    });
    return;
  }
  if (error instanceof import_zod.ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: error.issues[0]?.message ?? "Invalid input",
        details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
      }
    });
    return;
  }
  if (error instanceof InsufficientStockError) {
    res.status(409).json({ error: { code: "OUT_OF_STOCK", message: error.message, details: error.details } });
    return;
  }
  if (error instanceof DuplicateOrderError) {
    res.status(200).json({ error: { code: "DUPLICATE_ORDER", message: error.message, details: { orderId: error.existingOrderId } } });
    return;
  }
  const message = error instanceof Error ? error.message : "Unexpected error";
  logger.error("unhandled route error", { message });
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong on our side. Please try again." }
  });
}
function notFoundHandler(_req, res) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Endpoint not found" } });
}

// server/rateLimit.ts
var buckets = /* @__PURE__ */ new Map();
var clientKey = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? "").split(",")[0].trim();
  return ip || req.ip || req.socket.remoteAddress || "unknown";
};
function rateLimit(options) {
  const { windowMs, max, keyPrefix, message } = options;
  const buildKey = options.key ?? clientKey;
  return (req, res, next) => {
    const now = Date.now();
    const key = `${keyPrefix}:${buildKey(req)}`;
    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((at) => now - at < windowMs);
    bucket.hits.push(now);
    buckets.set(key, bucket);
    const remaining = Math.max(0, max - bucket.hits.length);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    if (bucket.hits.length > max) {
      res.setHeader("Retry-After", String(Math.ceil(windowMs / 1e3)));
      next(tooManyRequests(message ?? "Too many attempts. Please wait a moment and try again."));
      return;
    }
    next();
  };
}

// server/store/index.ts
var import_bcryptjs = __toESM(require("bcryptjs"));

// server/db.ts
var import_pg = __toESM(require("pg"));
var { Pool } = import_pg.default;
var pool = null;
function getDatabaseUrl() {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}
function needsSsl(url) {
  if (/localhost|127\.0\.0\.1|::1/.test(url)) return false;
  if (/sslmode=disable/.test(url)) return false;
  return { rejectUnauthorized: false };
}
function getPool() {
  if (pool) return pool;
  const url = getDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  pool = new Pool({
    connectionString: url,
    ssl: needsSsl(url),
    max: Number(process.env.PG_POOL_MAX ?? 3),
    idleTimeoutMillis: 1e4,
    connectionTimeoutMillis: 8e3,
    allowExitOnIdle: true
  });
  pool.on("error", (error) => logger.error("postgres pool error", { message: error.message }));
  return pool;
}
async function query(text, params = []) {
  const result = await getPool().query(text, params);
  return result.rows;
}
async function queryOne(text, params = []) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}
async function transaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      logger.error("rollback failed", { message: rollbackError.message });
    }
    throw error;
  } finally {
    client.release();
  }
}

// shared/demo.ts
var DEMO_EMAILS = {
  customer: "customer@slicecraft.dev",
  customer2: "priya@slicecraft.dev",
  kitchen: "kitchen@slicecraft.dev",
  rider: "rider@slicecraft.dev",
  admin: "admin@slicecraft.dev"
};
var DEMO_PASSWORDS = {
  customer: "Slice1234",
  customer2: "Craft1234",
  kitchen: "Kitchen1234",
  rider: "Rider1234",
  admin: "Admin1234"
};

// server/seedData.ts
var item = (data) => data;
var seedMenuItems = [
  item({
    slug: "margherita-classica",
    name: "Margherita Classica",
    description: "Slow-fermented dough, San Marzano tomato, fior di latte and torn basil.",
    category: "pizza",
    basePrice: 249,
    veg: true,
    spicy: 0,
    tags: ["classic", "cheese", "bestseller"],
    available: true,
    stock: 40,
    calories: 780,
    accent: "#E4572E",
    image: "/images/pizza-margherita.svg",
    rating: 4.8,
    ratingCount: 212
  }),
  item({
    slug: "paneer-tikka-blast",
    name: "Paneer Tikka Blast",
    description: "Tandoori paneer, charred onion, mint drizzle and a smoky tomato base.",
    category: "pizza",
    basePrice: 349,
    veg: true,
    spicy: 2,
    tags: ["paneer", "tandoori", "bestseller"],
    available: true,
    stock: 35,
    calories: 910,
    accent: "#F4A259",
    image: "/images/pizza-paneer.svg",
    rating: 4.7,
    ratingCount: 168
  }),
  item({
    slug: "farmhouse-supreme",
    name: "Farmhouse Supreme",
    description: "Capsicum, sweet corn, mushroom, olives and cherry tomato on a cheesy base.",
    category: "pizza",
    basePrice: 399,
    veg: true,
    spicy: 1,
    tags: ["loaded", "veg"],
    available: true,
    stock: 30,
    calories: 940,
    accent: "#7BAE48",
    image: "/images/pizza-farmhouse.svg",
    rating: 4.6,
    ratingCount: 143
  }),
  item({
    slug: "peri-peri-chicken",
    name: "Peri Peri Chicken",
    description: "Flame-grilled chicken, peri peri glaze, red onion and roasted pepper.",
    category: "pizza",
    basePrice: 429,
    veg: false,
    spicy: 3,
    tags: ["spicy", "chicken"],
    available: true,
    stock: 28,
    calories: 1020,
    accent: "#D64545",
    image: "/images/pizza-periperi.svg",
    rating: 4.9,
    ratingCount: 231
  }),
  item({
    slug: "pepperoni-craft",
    name: "Pepperoni Craft",
    description: "Cup-and-char pepperoni, aged mozzarella and a hit of hot honey.",
    category: "pizza",
    basePrice: 449,
    veg: false,
    spicy: 1,
    tags: ["pepperoni", "bestseller"],
    available: true,
    stock: 26,
    calories: 1080,
    accent: "#B23A2E",
    image: "/images/pizza-pepperoni.svg",
    rating: 4.9,
    ratingCount: 318
  }),
  item({
    slug: "smoked-bbq-chicken",
    name: "Smoked BBQ Chicken",
    description: "Smoked chicken thigh, barbecue swirl, caramelised onion, cheddar blend.",
    category: "pizza",
    basePrice: 469,
    veg: false,
    spicy: 1,
    tags: ["bbq", "chicken"],
    available: true,
    stock: 22,
    calories: 1120,
    accent: "#8C5A2B",
    image: "/images/pizza-bbq.svg",
    rating: 4.7,
    ratingCount: 121
  }),
  item({
    slug: "four-cheese-fondue",
    name: "Four Cheese Fondue",
    description: "Mozzarella, cheddar, parmesan and blue cheese with a garlic butter rim.",
    category: "pizza",
    basePrice: 419,
    veg: true,
    spicy: 0,
    tags: ["cheese", "premium"],
    available: true,
    stock: 24,
    calories: 1150,
    accent: "#F2C14E",
    image: "/images/pizza-fourcheese.svg",
    rating: 4.6,
    ratingCount: 96
  }),
  item({
    slug: "truffle-mushroom",
    name: "Truffle Mushroom",
    description: "Wild mushrooms, truffle cream, thyme and parmesan crisps.",
    category: "pizza",
    basePrice: 479,
    veg: true,
    spicy: 0,
    tags: ["mushroom", "premium"],
    available: true,
    stock: 18,
    calories: 980,
    accent: "#7A6A58",
    image: "/images/pizza-truffle.svg",
    rating: 4.8,
    ratingCount: 87
  }),
  item({
    slug: "schezwan-veggie-heat",
    name: "Schezwan Veggie Heat",
    description: "Schezwan sauce, crunchy veggies, spring onion and toasted sesame.",
    category: "pizza",
    basePrice: 379,
    veg: true,
    spicy: 3,
    tags: ["spicy", "indo-chinese"],
    available: true,
    stock: 32,
    calories: 890,
    accent: "#C0392B",
    image: "/images/pizza-schezwan.svg",
    rating: 4.5,
    ratingCount: 76
  }),
  item({
    slug: "chicken-tikka-masala",
    name: "Chicken Tikka Masala",
    description: "Makhani base, chicken tikka, coriander and a swirl of cream.",
    category: "pizza",
    basePrice: 459,
    veg: false,
    spicy: 2,
    tags: ["chicken", "masala"],
    available: true,
    stock: 20,
    calories: 1100,
    accent: "#C4622D",
    image: "/images/pizza-tikkamasala.svg",
    rating: 4.7,
    ratingCount: 154
  }),
  item({
    slug: "garlic-breadsticks",
    name: "Garlic Breadsticks",
    description: "Baked to order with garlic butter, parsley and a side of marinara.",
    category: "sides",
    basePrice: 149,
    veg: true,
    spicy: 0,
    tags: ["shareable"],
    available: true,
    stock: 60,
    calories: 420,
    accent: "#D9A34A",
    image: "/images/side-breadsticks.svg",
    rating: 4.6,
    ratingCount: 188
  }),
  item({
    slug: "cheesy-stuffed-garlic",
    name: "Cheesy Stuffed Garlic",
    description: "Stuffed with molten mozzarella, dusted with oregano and chilli.",
    category: "sides",
    basePrice: 199,
    veg: true,
    spicy: 1,
    tags: ["cheese", "shareable"],
    available: true,
    stock: 45,
    calories: 560,
    accent: "#E8B84B",
    image: "/images/side-stuffed-garlic.svg",
    rating: 4.7,
    ratingCount: 132
  }),
  item({
    slug: "peri-peri-fries",
    name: "Peri Peri Fries",
    description: "Skin-on fries tossed in house peri peri dust, with garlic aioli.",
    category: "sides",
    basePrice: 169,
    veg: true,
    spicy: 2,
    tags: ["spicy", "crispy"],
    available: true,
    stock: 55,
    calories: 480,
    accent: "#E07A3F",
    image: "/images/side-fries.svg",
    rating: 4.5,
    ratingCount: 201
  }),
  item({
    slug: "chicken-wings-6pc",
    name: "Chicken Wings (6 pc)",
    description: "Double-fried wings glazed in honey chilli or classic hot buffalo.",
    category: "sides",
    basePrice: 259,
    veg: false,
    spicy: 2,
    tags: ["chicken", "shareable"],
    available: true,
    stock: 40,
    calories: 640,
    accent: "#B03A2E",
    image: "/images/side-wings.svg",
    rating: 4.8,
    ratingCount: 176
  }),
  item({
    slug: "jalapeno-cheese-poppers",
    name: "Jalape\xF1o Cheese Poppers",
    description: "Crisp panko shell, molten cheese centre, jalape\xF1o heat.",
    category: "sides",
    basePrice: 189,
    veg: true,
    spicy: 1,
    tags: ["cheese", "crispy"],
    available: true,
    stock: 38,
    calories: 510,
    accent: "#6E8B3D",
    image: "/images/side-poppers.svg",
    rating: 4.4,
    ratingCount: 64
  }),
  item({
    slug: "cold-coffee-frappe",
    name: "Cold Coffee Frappe",
    description: "Cold brew blended with milk, dark cocoa and a soft cream cap.",
    category: "drinks",
    basePrice: 159,
    veg: true,
    spicy: 0,
    tags: ["coffee"],
    available: true,
    stock: 70,
    calories: 260,
    accent: "#7B5E44",
    image: "/images/drink-coffee.svg",
    rating: 4.6,
    ratingCount: 92
  }),
  item({
    slug: "fresh-lime-soda",
    name: "Fresh Lime Soda",
    description: "Hand-squeezed lime, soda, black salt. Sweet or salted.",
    category: "drinks",
    basePrice: 99,
    veg: true,
    spicy: 0,
    tags: ["refreshing"],
    available: true,
    stock: 90,
    calories: 90,
    accent: "#8FBF4F",
    image: "/images/drink-lime.svg",
    rating: 4.4,
    ratingCount: 58
  }),
  item({
    slug: "cola-500ml",
    name: "Cola 500ml",
    description: "Ice-cold classic cola, served in a chilled bottle.",
    category: "drinks",
    basePrice: 79,
    veg: true,
    spicy: 0,
    tags: ["chilled"],
    available: true,
    stock: 120,
    calories: 210,
    accent: "#8C4A3F",
    image: "/images/drink-cola.svg",
    rating: 4.2,
    ratingCount: 40
  }),
  item({
    slug: "berry-iced-tea",
    name: "Berry Iced Tea",
    description: "Black tea cold-brewed with cranberry and a squeeze of orange.",
    category: "drinks",
    basePrice: 129,
    veg: true,
    spicy: 0,
    tags: ["refreshing"],
    available: true,
    stock: 65,
    calories: 110,
    accent: "#B9466C",
    image: "/images/drink-icedtea.svg",
    rating: 4.5,
    ratingCount: 73
  }),
  item({
    slug: "choco-lava-cake",
    name: "Choco Lava Cake",
    description: "Warm 70% dark chocolate cake with a molten centre.",
    category: "dessert",
    basePrice: 149,
    veg: true,
    spicy: 0,
    tags: ["chocolate", "warm"],
    available: true,
    stock: 50,
    calories: 380,
    accent: "#5A3620",
    image: "/images/dessert-lava.svg",
    rating: 4.8,
    ratingCount: 164
  }),
  item({
    slug: "tiramisu-tub",
    name: "Tiramisu Tub",
    description: "Espresso-soaked sponge, mascarpone cream, cocoa dust.",
    category: "dessert",
    basePrice: 199,
    veg: true,
    spicy: 0,
    tags: ["coffee"],
    available: true,
    stock: 30,
    calories: 420,
    accent: "#93705A",
    image: "/images/dessert-tiramisu.svg",
    rating: 4.7,
    ratingCount: 88
  }),
  item({
    slug: "cinnamon-sugar-twists",
    name: "Cinnamon Sugar Twists",
    description: "Pizza-dough twists rolled in cinnamon sugar, served warm.",
    category: "dessert",
    basePrice: 139,
    veg: true,
    spicy: 0,
    tags: ["warm", "shareable"],
    available: true,
    stock: 42,
    calories: 340,
    accent: "#C08B4F",
    image: "/images/dessert-twists.svg",
    rating: 4.5,
    ratingCount: 51
  })
];
var seedToppings = [
  { name: "Extra Mozzarella", type: "cheese", price: 69, stock: 200, available: true },
  { name: "Mozzarella Pearls", type: "cheese", price: 59, stock: 150, available: true },
  { name: "Paneer Cubes", type: "veg", price: 69, stock: 120, available: true },
  { name: "Bell Peppers", type: "veg", price: 39, stock: 180, available: true },
  { name: "Onion & Capsicum", type: "veg", price: 39, stock: 180, available: true },
  { name: "Sweet Corn", type: "veg", price: 35, stock: 160, available: true },
  { name: "Black Olives", type: "veg", price: 49, stock: 140, available: true },
  { name: "Jalape\xF1os", type: "veg", price: 45, stock: 130, available: true },
  { name: "Mushrooms", type: "veg", price: 49, stock: 110, available: true },
  { name: "Sun-dried Tomatoes", type: "veg", price: 59, stock: 90, available: true },
  { name: "Peri Peri Chicken", type: "nonveg", price: 89, stock: 80, available: true },
  { name: "Chicken Tikka", type: "nonveg", price: 89, stock: 80, available: true },
  { name: "Smoked Pepperoni", type: "nonveg", price: 99, stock: 70, available: true },
  { name: "Basil Pesto Drizzle", type: "sauce", price: 49, stock: 100, available: true },
  { name: "Oregano & Chilli Flakes", type: "sauce", price: 15, stock: 300, available: true }
];
var seedCoupons = [
  {
    code: "SLICE20",
    description: "20% off your order (max \u20B9150) above \u20B9399",
    type: "PERCENT",
    value: 20,
    minSubtotal: 399,
    maxDiscount: 150,
    active: true,
    expiresAt: null,
    usageLimit: 0
  },
  {
    code: "FLAT100",
    description: "Flat \u20B9100 off orders above \u20B9599",
    type: "FLAT",
    value: 100,
    minSubtotal: 599,
    maxDiscount: null,
    active: true,
    expiresAt: null,
    usageLimit: 0
  },
  {
    code: "FIRSTSLICE",
    description: "25% off your first slice (max \u20B9200) above \u20B9299",
    type: "PERCENT",
    value: 25,
    minSubtotal: 299,
    maxDiscount: 200,
    active: true,
    expiresAt: null,
    usageLimit: 500
  },
  {
    code: "CHEESY50",
    description: "Flat \u20B950 off above \u20B9249",
    type: "FLAT",
    value: 50,
    minSubtotal: 249,
    maxDiscount: null,
    active: true,
    expiresAt: null,
    usageLimit: 0
  },
  {
    code: "WEEKEND30",
    description: "Retired weekend promo \u2014 kept to show the inactive state",
    type: "PERCENT",
    value: 30,
    minSubtotal: 799,
    maxDiscount: 300,
    active: false,
    expiresAt: null,
    usageLimit: 100
  }
];
function buildSeedInput() {
  return {
    users: [],
    menuItems: seedMenuItems.map((menuItem) => ({
      slug: menuItem.slug,
      name: menuItem.name,
      description: menuItem.description,
      category: menuItem.category,
      basePrice: menuItem.basePrice,
      image: menuItem.image,
      accent: menuItem.accent,
      veg: menuItem.veg,
      spicy: menuItem.spicy,
      tags: menuItem.tags,
      available: menuItem.available,
      stock: menuItem.stock,
      calories: menuItem.calories,
      rating: menuItem.rating ?? 4.5,
      ratingCount: menuItem.ratingCount ?? 0
    })),
    toppings: seedToppings,
    coupons: seedCoupons
  };
}

// server/services/orders.ts
var import_node_crypto2 = require("node:crypto");

// shared/constants.ts
var SIZES = {
  S: { id: "S", label: "Small", inches: 8, priceFactor: 0.85, slices: 4 },
  M: { id: "M", label: "Medium", inches: 10, priceFactor: 1, slices: 6 },
  L: { id: "L", label: "Large", inches: 12, priceFactor: 1.24, slices: 8 }
};
var CRUSTS = {
  classic: { id: "classic", label: "Classic hand-tossed", priceDelta: 0, note: "Airy, blistered edge" },
  thin: { id: "thin", label: "Thin & crispy", priceDelta: 30, note: "Stone-baked, extra crunch" },
  cheeseburst: { id: "cheeseburst", label: "Cheese burst", priceDelta: 90, note: "Molten mozzarella rim" },
  wheat: { id: "wheat", label: "Whole wheat", priceDelta: 40, note: "Slow-fermented atta base" }
};
var CATEGORIES = ["pizza", "sides", "drinks", "dessert"];
var CATEGORY_LABELS = {
  pizza: "Pizzas",
  sides: "Sides",
  drinks: "Drinks",
  dessert: "Desserts"
};
var ROLES = ["CUSTOMER", "KITCHEN", "RIDER", "ADMIN"];
var ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED"
];
var FULFILMENTS = ["DELIVERY", "PICKUP"];
var PAYMENT_METHODS = ["UPI", "CARD", "COD"];
var TOPPING_TYPES = ["veg", "nonveg", "cheese", "sauce"];
var TAX_RATE = 0.05;
var DELIVERY_FEE = 49;
var FREE_DELIVERY_THRESHOLD = 399;
var OPEN_HOUR = 11;
var CLOSE_HOUR = 23;
var SLOT_STEP_MINUTES = 30;
var SLOT_LEAD_MINUTES = 45;
var POINTS_PER_RUPEE = 1 / 10;
var POINT_VALUE = 0.5;
var MAX_REDEEM_RATIO = 0.3;
var MAX_ITEM_QUANTITY = 20;
var MAX_TOPPINGS_PER_PIZZA = 8;
var MIN_ORDER_VALUE = 99;
var ORDER_STATUS_FLOW = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY"],
  READY: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: []
};

// shared/orderState.ts
var TRANSITION_ROLES = {
  "PLACED->CONFIRMED": ["KITCHEN", "ADMIN"],
  "PLACED->CANCELLED": ["CUSTOMER", "ADMIN"],
  "CONFIRMED->PREPARING": ["KITCHEN", "ADMIN"],
  "CONFIRMED->CANCELLED": ["CUSTOMER", "ADMIN"],
  "PREPARING->READY": ["KITCHEN", "ADMIN"],
  "READY->OUT_FOR_DELIVERY": ["RIDER", "KITCHEN", "ADMIN"],
  "READY->DELIVERED": ["KITCHEN", "ADMIN"],
  // pickup handover
  "OUT_FOR_DELIVERY->DELIVERED": ["RIDER", "ADMIN"]
};
function canTransition(from, to, role, fulfilment = "DELIVERY") {
  if (!ORDER_STATUS_FLOW[from]?.includes(to)) return false;
  if (fulfilment === "PICKUP" && to === "OUT_FOR_DELIVERY") return false;
  if (fulfilment === "DELIVERY" && from === "READY" && to === "DELIVERED") return false;
  const allowed = TRANSITION_ROLES[`${from}->${to}`] ?? [];
  return allowed.includes(role);
}
function requiresDeliveryPin(from, to) {
  return from === "OUT_FOR_DELIVERY" && to === "DELIVERED";
}

// shared/pricing.ts
var roundRupees = (value) => Math.round(value);
var sizeFactor = (sizeId) => sizeId && sizeId in SIZES ? SIZES[sizeId].priceFactor : 1;
var crustDelta = (crustId) => crustId && crustId in CRUSTS ? CRUSTS[crustId].priceDelta : 0;
var toppingsTotal = (toppings) => (toppings ?? []).reduce((sum, topping) => sum + topping.price, 0);
function pizzaUnitPrice(line) {
  const hasHalf = typeof line.halfBasePrice === "number" && line.halfBasePrice > 0;
  const base = hasHalf ? (line.basePrice + line.halfBasePrice) / 2 : line.basePrice;
  const sized = roundRupees(base * sizeFactor(line.sizeId));
  return sized + crustDelta(line.crustId) + toppingsTotal(line.toppings);
}
function lineUnitPrice(line) {
  if (line.category !== "pizza") return roundRupees(line.basePrice);
  return pizzaUnitPrice(line);
}
function lineTotal(line) {
  return lineUnitPrice(line) * Math.max(1, Math.trunc(line.quantity));
}
function cartSubtotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
function evaluateCoupon(subtotal, coupon, now = /* @__PURE__ */ new Date()) {
  void now;
  if (!coupon) return { discount: 0, ok: false, reason: "No coupon applied" };
  if (subtotal <= 0) return { discount: 0, ok: false, reason: "Add something to the cart first" };
  if (coupon.minSubtotal > 0 && subtotal < coupon.minSubtotal) {
    return {
      discount: 0,
      ok: false,
      reason: `Minimum order of \u20B9${coupon.minSubtotal} required for this coupon`
    };
  }
  let discount = coupon.type === "PERCENT" ? roundRupees(subtotal * coupon.value / 100) : roundRupees(coupon.value);
  if (coupon.maxDiscount && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  discount = Math.max(0, Math.min(discount, subtotal - 1));
  return { discount, ok: discount > 0, reason: discount > 0 ? null : "Coupon has no value for this cart" };
}
function computeTotals(input) {
  const subtotal = cartSubtotal(input.lines);
  const couponResult = evaluateCoupon(subtotal, input.coupon ?? null);
  const couponDiscount = couponResult.discount;
  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  const requestedPoints = Math.max(0, Math.trunc(input.pointsToRedeem ?? 0));
  const balance = Math.max(0, Math.trunc(input.pointsBalance ?? 0));
  const pointsCapByRatio = Math.floor(afterCoupon * MAX_REDEEM_RATIO / POINT_VALUE);
  const pointsRedeemed = Math.min(requestedPoints, balance, pointsCapByRatio);
  const pointsDiscount = Math.min(
    afterCoupon,
    Math.max(0, roundRupees(pointsRedeemed * POINT_VALUE))
  );
  const discount = Math.min(subtotal, couponDiscount + pointsDiscount);
  const taxable = Math.max(0, subtotal - discount);
  const tax = roundRupees(taxable * TAX_RATE);
  const qualifiesForFreeDelivery = taxable >= FREE_DELIVERY_THRESHOLD;
  const deliveryFee = input.fulfilment === "DELIVERY" ? subtotal === 0 || qualifiesForFreeDelivery ? 0 : DELIVERY_FEE : 0;
  const total = taxable + tax + deliveryFee;
  return {
    subtotal,
    couponDiscount,
    pointsDiscount,
    discount,
    taxable,
    tax,
    deliveryFee,
    total,
    pointsRedeemed,
    pointsEarned: Math.floor(total * POINTS_PER_RUPEE),
    freeDeliveryGap: input.fulfilment === "DELIVERY" ? Math.max(0, FREE_DELIVERY_THRESHOLD - taxable) : 0
  };
}
var toPaise = (rupees) => Math.round(rupees * 100);

// shared/slots.ts
var pad = (n) => String(n).padStart(2, "0");
var dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
function formatTime(date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${pad(minutes)} ${suffix}`;
}
function dayLabel(offset, date) {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
function buildSlots(now, options = {}) {
  const {
    days = 2,
    leadMinutes = SLOT_LEAD_MINUTES,
    stepMinutes = SLOT_STEP_MINUTES,
    openHour = OPEN_HOUR,
    closeHour = CLOSE_HOUR
  } = options;
  const earliest = new Date(now.getTime() + leadMinutes * 6e4);
  const slots = [];
  for (let dayOffset = 0; dayOffset < days; dayOffset += 1) {
    const dayStart = new Date(now);
    dayStart.setDate(dayStart.getDate() + dayOffset);
    dayStart.setHours(openHour, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(closeHour, 0, 0, 0);
    const lastSlot = new Date(dayEnd.getTime() - stepMinutes * 6e4);
    for (let cursor = new Date(dayStart); cursor <= lastSlot; cursor = new Date(cursor.getTime() + stepMinutes * 6e4)) {
      const startsAt = new Date(cursor);
      slots.push({
        id: `${dateKey(startsAt)}T${pad(startsAt.getHours())}:${pad(startsAt.getMinutes())}`,
        time: formatTime(startsAt),
        day: dayLabel(dayOffset, startsAt),
        startsAt: startsAt.toISOString(),
        available: startsAt.getTime() >= earliest.getTime()
      });
    }
  }
  return slots;
}
function findSlot(now, slotId) {
  return buildSlots(now).find((slot) => slot.id === slotId) ?? null;
}
function isSlotBookable(now, slotId) {
  const slot = findSlot(now, slotId);
  return Boolean(slot?.available);
}
function slotLabel(slotId) {
  const [day, time] = slotId.split("T");
  if (!time) return slotId;
  const [hourText, minuteText] = time.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const today = dateKey(/* @__PURE__ */ new Date());
  const tomorrow = dateKey(new Date(Date.now() + 864e5));
  const dayLabelText = day === today ? "Today" : day === tomorrow ? "Tomorrow" : day;
  return `${dayLabelText} \xB7 ${displayHour}:${pad(minute)} ${suffix}`;
}
function etaMinutesFor(status) {
  switch (status) {
    case "PLACED":
      return 38;
    case "CONFIRMED":
      return 32;
    case "PREPARING":
      return 22;
    case "READY":
      return 12;
    case "OUT_FOR_DELIVERY":
      return 7;
    default:
      return null;
  }
}

// server/services/orders.ts
var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var makeOrderCode = () => `SC-${Array.from({ length: 6 }, () => CODE_ALPHABET[(0, import_node_crypto2.randomInt)(CODE_ALPHABET.length)]).join("")}`;
var makeDeliveryPin = () => String((0, import_node_crypto2.randomInt)(1e3, 1e4));
var toppingRefs = (toppings) => toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price }));
async function priceCart(input) {
  const store2 = input.store ?? getStore();
  const lines = [];
  const menuUsage = /* @__PURE__ */ new Map();
  const toppingUsage = /* @__PURE__ */ new Map();
  for (const [index, raw] of input.items.entries()) {
    const quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.trunc(raw.quantity)));
    const menuItem = await store2.findMenuItem(raw.menuItemId);
    if (!menuItem) throw unprocessable("One of the items is no longer on the menu. Please refresh your cart.");
    if (!menuItem.available) throw unprocessable(`${menuItem.name} is sold out right now.`);
    let halfItem = null;
    if (raw.halfOfItemId) {
      if (menuItem.category !== "pizza") throw unprocessable("Half-and-half is only available for pizzas.");
      halfItem = await store2.findMenuItem(raw.halfOfItemId);
      if (!halfItem) throw unprocessable("The second half you picked is no longer available.");
      if (halfItem.category !== "pizza") throw unprocessable("Pick another pizza for the second half.");
      if (!halfItem.available) throw unprocessable(`${halfItem.name} is sold out right now.`);
    }
    let sizeId = null;
    let crustId = null;
    let toppings = [];
    if (menuItem.category === "pizza") {
      sizeId = raw.sizeId && raw.sizeId in SIZES ? raw.sizeId : "M";
      crustId = raw.crustId && raw.crustId in CRUSTS ? raw.crustId : "classic";
      const requestedToppings = [...new Set(raw.toppingIds ?? [])];
      for (const toppingId of requestedToppings) {
        const topping = await store2.findTopping(toppingId);
        if (!topping) throw unprocessable("A topping you picked is no longer available.");
        if (!topping.available) throw unprocessable(`${topping.name} is out of stock right now.`);
        toppings.push(topping);
      }
    }
    const priceable = {
      category: menuItem.category,
      basePrice: menuItem.basePrice,
      halfBasePrice: halfItem ? halfItem.basePrice : null,
      quantity,
      sizeId,
      crustId,
      toppings: toppingRefs(toppings)
    };
    const unitPrice = lineUnitPrice(priceable);
    lines.push({
      key: `${menuItem.id}-${sizeId ?? "std"}-${crustId ?? "std"}-${halfItem?.id ?? "single"}-${toppings.map((topping) => topping.id).sort().join("_")}-${index}`,
      menuItem,
      halfItem,
      quantity,
      sizeId,
      crustId,
      toppings,
      note: raw.note ?? null,
      priceable,
      unitPrice,
      lineTotal: unitPrice * quantity
    });
    menuUsage.set(menuItem.id, (menuUsage.get(menuItem.id) ?? 0) + quantity);
    if (halfItem) {
      menuUsage.set(halfItem.id, (menuUsage.get(halfItem.id) ?? 0) + Math.ceil(quantity / 2));
    }
    for (const topping of toppings) {
      toppingUsage.set(topping.id, (toppingUsage.get(topping.id) ?? 0) + quantity);
    }
  }
  let coupon = null;
  let couponError = null;
  if (input.couponCode) {
    coupon = await store2.findCouponByCode(input.couponCode);
    if (!coupon) {
      couponError = `Coupon ${input.couponCode.toUpperCase()} does not exist`;
    } else if (!coupon.active) {
      couponError = "That coupon is no longer active";
    } else if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      couponError = "That coupon has expired";
    } else if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      couponError = "That coupon has been fully redeemed";
    }
    if (couponError) coupon = null;
  }
  const totals = computeTotals({
    lines: lines.map((line) => line.priceable),
    fulfilment: input.fulfilment,
    coupon,
    pointsToRedeem: input.pointsToRedeem ?? 0,
    pointsBalance: input.pointsBalance ?? 0
  });
  if (coupon && totals.couponDiscount === 0) {
    const evaluation = evaluateCoupon(totals.subtotal, coupon);
    if (!evaluation.ok && evaluation.reason) {
      couponError = evaluation.reason;
      coupon = null;
    }
  }
  return {
    lines,
    totals,
    coupon,
    couponError,
    stock: {
      menuItems: [...menuUsage.entries()].map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
      toppings: [...toppingUsage.entries()].map(([toppingId, quantity]) => ({ toppingId, quantity }))
    }
  };
}
function serializeOrder(order, options = {}) {
  const viewer = options.viewer ?? null;
  const isOwner = viewer?.id === order.userId;
  const canSeePin = isOwner || viewer?.role === "ADMIN" || viewer?.role === "KITCHEN";
  const customer = options.customer ?? null;
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    fulfilment: order.fulfilment,
    slot: order.slot,
    slotLabel: slotLabel(order.slot),
    address: order.addressSnapshot ? { id: order.addressId ?? "", ...order.addressSnapshot } : null,
    items: order.items.map((line) => ({
      id: line.id,
      menuItemId: line.menuItemId,
      name: line.name,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      sizeId: line.sizeId,
      crustId: line.crustId,
      halfName: line.halfName,
      halfOfItemId: line.halfOfItemId,
      toppings: line.toppings ?? [],
      image: line.image,
      category: line.category,
      note: line.note
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    deliveryFee: order.deliveryFee,
    total: order.total,
    pointsRedeemed: order.pointsRedeemed,
    pointsEarned: order.pointsEarned,
    couponCode: order.couponCode,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentRef: order.paymentRef,
    rating: order.rating,
    review: order.review,
    riderName: order.riderName,
    etaMinutes: etaMinutesFor(order.status),
    deliveryPin: canSeePin ? order.deliveryPin : null,
    createdAt: order.createdAt.toISOString(),
    events: order.events.map((event) => ({
      status: event.status,
      at: event.at.toISOString(),
      actorRole: event.actorRole,
      note: event.note
    })),
    ...customer ? { customer: { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone } } : {}
  };
}
async function uniqueOrderCode(store2) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeOrderCode();
    const clash = await store2.findOrderByCode(code);
    if (!clash) return code;
  }
  return `SC-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}
async function createOrderForUser(input) {
  const store2 = getStore();
  const now = input.now ?? /* @__PURE__ */ new Date();
  const { payload, user } = input;
  if (payload.idempotencyKey) {
    const existing = await store2.findOrderByIdempotencyKey(payload.idempotencyKey);
    if (existing) {
      return { order: serializeOrder(existing, { viewer: user, customer: user }), reused: true };
    }
  }
  const priced = await priceCart({
    items: payload.items,
    fulfilment: payload.fulfilment,
    couponCode: payload.couponCode ?? null,
    pointsToRedeem: payload.pointsToRedeem ?? 0,
    pointsBalance: user.loyaltyPoints,
    store: store2
  });
  if (priced.couponError) throw unprocessable(priced.couponError);
  if (priced.totals.subtotal < MIN_ORDER_VALUE) {
    throw unprocessable(`Minimum order value is \u20B9${MIN_ORDER_VALUE}. Add a little more to your cart.`);
  }
  if (!isSlotBookable(now, payload.slot)) {
    throw unprocessable("That delivery slot just closed. Please pick another one.");
  }
  let addressSnapshot = null;
  if (payload.fulfilment === "DELIVERY") {
    if (!payload.addressId) throw unprocessable("Choose a delivery address first");
    const address = await store2.findAddress(payload.addressId);
    if (!address) throw unprocessable("That address no longer exists");
    if (address.userId !== user.id) throw forbidden("That address belongs to another account");
    addressSnapshot = {
      label: address.label,
      name: address.name,
      phone: address.phone,
      house: address.house,
      street: address.street,
      area: address.area,
      city: address.city,
      pincode: address.pincode,
      landmark: address.landmark
    };
  }
  const paymentMethod = payload.paymentMethod;
  const status = "PLACED";
  const paymentStatus = paymentMethod === "COD" ? "CASH_ON_DELIVERY" : "PENDING";
  const code = await uniqueOrderCode(store2);
  const deliveryPin = makeDeliveryPin();
  await store2.reserveStock(priced.stock);
  try {
    const order = await store2.createOrder({
      code,
      userId: user.id,
      status,
      fulfilment: payload.fulfilment,
      slot: payload.slot,
      addressId: payload.addressId ?? null,
      addressSnapshot,
      subtotal: priced.totals.subtotal,
      discount: priced.totals.discount,
      tax: priced.totals.tax,
      deliveryFee: priced.totals.deliveryFee,
      total: priced.totals.total,
      pointsRedeemed: priced.totals.pointsRedeemed,
      pointsEarned: priced.totals.pointsEarned,
      couponCode: priced.coupon?.code ?? null,
      paymentMethod,
      paymentStatus,
      deliveryPin,
      notes: payload.notes ?? null,
      idempotencyKey: payload.idempotencyKey ?? null
    });
    await store2.createOrderItems(
      priced.lines.map((line) => ({
        orderId: order.id,
        menuItemId: line.menuItem.id,
        name: line.menuItem.name,
        image: line.menuItem.image,
        category: line.menuItem.category,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        sizeId: line.sizeId,
        crustId: line.crustId,
        halfName: line.halfItem?.name ?? null,
        halfOfItemId: line.halfItem?.id ?? null,
        toppings: toppingRefs(line.toppings),
        note: line.note
      }))
    );
    await store2.addOrderEvent(order.id, "PLACED", "SYSTEM", "Order received");
    if (priced.coupon) await store2.incrementCouponUsage(priced.coupon.code);
    if (priced.totals.pointsRedeemed > 0) {
      await store2.addLoyaltyPoints(user.id, -priced.totals.pointsRedeemed, `Redeemed on ${order.code}`, order.id);
    }
    const hydrated = await store2.findOrderById(order.id);
    return {
      order: serializeOrder(hydrated ?? { ...order, items: [], events: [] }, { viewer: user, customer: user }),
      reused: false
    };
  } catch (error) {
    await store2.releaseStock(priced.stock);
    throw error;
  }
}
async function changeOrderStatus(input) {
  const store2 = getStore();
  const order = await store2.findOrderById(input.orderId);
  if (!order) throw notFound("Order not found");
  if (!canTransition(order.status, input.nextStatus, input.actor.role, order.fulfilment)) {
    throw conflict(
      `Cannot move this order from ${order.status} to ${input.nextStatus} as ${input.actor.role.toLowerCase()}`
    );
  }
  if (requiresDeliveryPin(order.status, input.nextStatus)) {
    if (!input.pin) throw unprocessable("Enter the 4-digit PIN from the customer");
    if (input.pin !== order.deliveryPin) throw unprocessable("That PIN does not match this order");
  }
  const patch = { status: input.nextStatus };
  if (input.nextStatus === "OUT_FOR_DELIVERY") {
    patch.riderId = input.actor.id;
    patch.riderName = input.actor.name;
  }
  if (input.nextStatus === "DELIVERED") {
    if (order.paymentMethod === "COD") patch.paymentStatus = "PAID";
    patch.pointsEarned = order.pointsEarned;
  }
  const updated = await store2.updateOrder(order.id, patch);
  if (!updated) throw notFound("Order not found");
  await store2.addOrderEvent(
    order.id,
    input.nextStatus,
    input.actor.role,
    input.note ?? (input.nextStatus === "DELIVERED" ? "Handed over successfully" : null)
  );
  if (input.nextStatus === "DELIVERED" && order.pointsEarned > 0) {
    const alreadyCredited = order.events.some((event) => event.status === "DELIVERED");
    if (!alreadyCredited) {
      await store2.addLoyaltyPoints(order.userId, order.pointsEarned, `Earned on ${order.code}`, order.id);
    }
  }
  const fresh = await store2.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.actor });
}
async function cancelOrder(input) {
  const store2 = getStore();
  const order = await store2.findOrderById(input.orderId);
  if (!order) throw notFound("Order not found");
  const isOwner = order.userId === input.actor.id;
  const isAdmin = input.actor.role === "ADMIN";
  if (!isOwner && !isAdmin) throw forbidden("You can only cancel your own orders");
  const cancellable = order.status === "PLACED" || order.status === "CONFIRMED";
  if (!cancellable) {
    throw conflict(
      "This order is already in the kitchen and can no longer be cancelled. Please call the outlet instead."
    );
  }
  const patch = { status: "CANCELLED" };
  if (order.paymentStatus === "PAID") patch.paymentStatus = "REFUND_INITIATED";
  const updated = await store2.updateOrder(order.id, patch);
  if (!updated) throw notFound("Order not found");
  await store2.addOrderEvent(order.id, "CANCELLED", isOwner ? "CUSTOMER" : "ADMIN", input.note ?? "Cancelled before preparation");
  await store2.releaseStock({
    menuItems: order.items.map((line) => ({ menuItemId: line.menuItemId, quantity: line.quantity })),
    toppings: order.items.flatMap(
      (line) => (line.toppings ?? []).map((topping) => ({ toppingId: topping.id, quantity: line.quantity }))
    )
  });
  if (order.pointsRedeemed > 0) {
    await store2.addLoyaltyPoints(order.userId, order.pointsRedeemed, `Refunded from ${order.code}`, order.id);
  }
  const fresh = await store2.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.actor });
}
async function rateOrder(input) {
  const store2 = getStore();
  const order = await store2.findOrderById(input.orderId);
  if (!order) throw notFound("Order not found");
  if (order.userId !== input.user.id) throw forbidden("You can only rate your own orders");
  if (order.status !== "DELIVERED") throw unprocessable("You can rate an order once it is delivered");
  const updated = await store2.updateOrder(order.id, {
    rating: input.stars,
    review: input.comment?.trim() ? input.comment.trim() : null
  });
  if (!updated) throw notFound("Order not found");
  await store2.refreshMenuItemRating([...new Set(order.items.map((line) => line.menuItemId))]);
  await store2.addOrderEvent(order.id, "DELIVERED", "CUSTOMER", `Rated ${input.stars}/5`);
  const fresh = await store2.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.user });
}
async function getOrderForViewer(input) {
  const store2 = getStore();
  const order = input.orderId ? await store2.findOrderById(input.orderId) : input.code ? await store2.findOrderByCode(input.code) : null;
  if (!order) throw notFound("Order not found");
  const isOwner = order.userId === input.viewer.id;
  const isStaff = input.viewer.role === "ADMIN" || input.viewer.role === "KITCHEN" || input.viewer.role === "RIDER";
  if (!isOwner && !isStaff) throw forbidden("This order belongs to another account");
  const customer = await store2.findUserById(order.userId);
  return serializeOrder(order, { viewer: input.viewer, customer: isStaff ? customer : input.viewer });
}
async function listOrdersForViewer(input) {
  const store2 = getStore();
  const { viewer } = input;
  let orders;
  if (viewer.role === "CUSTOMER") {
    orders = await store2.listOrdersByUser(viewer.id, input.limit ?? 50);
  } else if (input.scope === "kitchen" || viewer.role === "KITCHEN") {
    orders = await store2.listOrders({
      status: input.status ?? ["PLACED", "CONFIRMED", "PREPARING", "READY"],
      search: input.search,
      limit: input.limit ?? 60
    });
  } else if (input.scope === "rider" || viewer.role === "RIDER") {
    orders = await store2.listOrders({
      status: input.status ?? ["READY", "OUT_FOR_DELIVERY", "DELIVERED"],
      search: input.search,
      limit: input.limit ?? 60
    });
  } else {
    orders = await store2.listOrders({ status: input.status, search: input.search, limit: input.limit ?? 100 });
  }
  return Promise.all(
    orders.map(async (order) => {
      const customer = await store2.findUserById(order.userId);
      return serializeOrder(order, { viewer, customer });
    })
  );
}

// server/seedActivity.ts
var SPECS = [
  {
    items: [
      { slug: "pepperoni-craft", quantity: 1, sizeId: "L", crustId: "cheeseburst", toppings: ["Extra Mozzarella"] },
      { slug: "garlic-breadsticks", quantity: 1 },
      { slug: "cola-500ml", quantity: 2 }
    ],
    status: "DELIVERED",
    daysAgo: 9,
    paymentMethod: "UPI",
    rating: 5,
    review: "Cheese burst rim is unreal. Arrived hot in 24 minutes.",
    couponCode: "SLICE20"
  },
  {
    items: [
      { slug: "paneer-tikka-blast", quantity: 2, sizeId: "M", crustId: "classic", toppings: ["Paneer Cubes", "Bell Peppers"] },
      { slug: "choco-lava-cake", quantity: 1 }
    ],
    status: "DELIVERED",
    daysAgo: 5,
    paymentMethod: "CARD",
    rating: 4,
    review: "Paneer was generous, lava cake could be warmer."
  },
  {
    items: [{ slug: "farmhouse-supreme", quantity: 1, sizeId: "M", crustId: "thin", toppings: ["Black Olives"] }],
    status: "DELIVERED",
    daysAgo: 2,
    paymentMethod: "COD",
    rating: 5,
    review: "Loaded properly, great crunch on the thin base."
  },
  {
    items: [
      { slug: "peri-peri-chicken", quantity: 1, sizeId: "L", crustId: "classic", toppings: ["Jalape\xF1os"] },
      { slug: "peri-peri-fries", quantity: 1 }
    ],
    status: "CANCELLED",
    daysAgo: 3,
    paymentMethod: "UPI"
  },
  {
    items: [{ slug: "truffle-mushroom", quantity: 1, sizeId: "M", crustId: "wheat" }],
    status: "PREPARING",
    daysAgo: 0,
    paymentMethod: "COD"
  }
];
var STATUS_CHAIN = {
  PLACED: ["PLACED"],
  CONFIRMED: ["PLACED", "CONFIRMED"],
  PREPARING: ["PLACED", "CONFIRMED", "PREPARING"],
  READY: ["PLACED", "CONFIRMED", "PREPARING", "READY"],
  OUT_FOR_DELIVERY: ["PLACED", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"],
  DELIVERED: ["PLACED", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"],
  CANCELLED: ["PLACED", "CANCELLED"]
};
async function seedDemoActivity(store2) {
  const customer = await store2.findUserByEmail(DEMO_EMAILS.customer);
  if (!customer) return;
  const existing = await store2.listOrdersByUser(customer.id, 1);
  if (existing.length > 0) return;
  const menu = await store2.listMenuItems();
  const toppings = await store2.listToppings();
  const slots = buildSlots(/* @__PURE__ */ new Date()).filter((slot) => slot.available);
  for (const [index, spec] of SPECS.entries()) {
    const payloadItems = spec.items.map((wanted) => {
      const item2 = menu.find((candidate) => candidate.slug === wanted.slug);
      if (!item2) return null;
      const toppingIds = (wanted.toppings ?? []).map((name) => toppings.find((topping) => topping.name === name)?.id).filter((toppingId) => Boolean(toppingId));
      return {
        menuItemId: item2.id,
        quantity: wanted.quantity,
        sizeId: wanted.sizeId,
        crustId: wanted.crustId ?? "classic",
        toppingIds
      };
    }).filter((item2) => Boolean(item2));
    if (!payloadItems.length) continue;
    const priced = await priceCart({
      items: payloadItems,
      fulfilment: "DELIVERY",
      couponCode: spec.couponCode ?? null,
      pointsBalance: customer.loyaltyPoints,
      store: store2
    });
    const createdAt = new Date(Date.now() - spec.daysAgo * 864e5);
    const order = await store2.createOrder({
      code: `SC-DEMO${index + 1}`,
      userId: customer.id,
      status: spec.status,
      fulfilment: "DELIVERY",
      slot: slots[index]?.id ?? slots[0]?.id ?? "pickup",
      addressId: null,
      addressSnapshot: {
        label: "Home",
        name: customer.name,
        phone: customer.phone ?? "9876543210",
        house: "402, Sunrise Residency",
        street: "12th Main, Indiranagar",
        area: "Indiranagar",
        city: "Bengaluru",
        pincode: "560038",
        landmark: "Opposite Metro station"
      },
      subtotal: priced.totals.subtotal,
      discount: priced.totals.discount,
      tax: priced.totals.tax,
      deliveryFee: priced.totals.deliveryFee,
      total: priced.totals.total,
      pointsRedeemed: 0,
      pointsEarned: priced.totals.pointsEarned,
      couponCode: priced.coupon?.code ?? null,
      paymentMethod: spec.paymentMethod,
      paymentStatus: spec.status === "CANCELLED" ? "REFUND_INITIATED" : spec.paymentMethod === "COD" ? "CASH_ON_DELIVERY" : "PAID",
      paymentRef: spec.paymentMethod === "COD" ? null : `pay_demo_${index + 1}`,
      deliveryPin: String(1e3 + index * 137).slice(0, 4),
      riderName: spec.status === "DELIVERED" ? "Rahul the Rider" : null,
      notes: null,
      createdAt
    });
    await store2.createOrderItems(
      priced.lines.map((line) => ({
        orderId: order.id,
        menuItemId: line.menuItem.id,
        name: line.menuItem.name,
        image: line.menuItem.image,
        category: line.menuItem.category,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        sizeId: line.sizeId,
        crustId: line.crustId,
        halfName: line.halfItem?.name ?? null,
        halfOfItemId: line.halfItem?.id ?? null,
        toppings: line.toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
        note: null
      }))
    );
    for (const status of STATUS_CHAIN[spec.status]) {
      await store2.addOrderEvent(order.id, status, status === "PLACED" ? "SYSTEM" : "KITCHEN", null);
    }
    if (spec.rating) {
      await store2.updateOrder(order.id, { rating: spec.rating, review: spec.review ?? null });
      await store2.refreshMenuItemRating([...new Set(priced.lines.map((line) => line.menuItem.id))]);
    }
  }
}

// server/seedCredentials.ts
var import_node_crypto3 = require("node:crypto");
var SEED_PASSWORD_ENV = {
  customer: "SEED_CUSTOMER_PASSWORD",
  customer2: "SEED_CUSTOMER2_PASSWORD",
  kitchen: "SEED_KITCHEN_PASSWORD",
  rider: "SEED_RIDER_PASSWORD",
  admin: "SEED_ADMIN_PASSWORD"
};
var STAFF_SEED_ROLES = ["kitchen", "rider", "admin"];
var PRIVATE_SEED_ROLES = [...STAFF_SEED_ROLES, "customer2"];
var MIN_PROD_PASSWORD_LENGTH = 12;
var PUBLIC_DEMO_PASSWORDS = new Set(Object.values(DEMO_PASSWORDS).map((value) => value.toLowerCase()));
var SeedCredentialError = class extends Error {
  /** Environment variables the operator still has to set. */
  missing;
  constructor(message, missing = []) {
    super(message);
    this.name = "SeedCredentialError";
    this.missing = missing;
  }
};
var read2 = (source, key) => {
  const value = source[key];
  if (value === void 0) return void 0;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : void 0;
};
var randomPassword = () => `${(0, import_node_crypto3.randomBytes)(24).toString("hex")}!`;
function resolveSeedPasswords(source = process.env, options = { production: false }) {
  const { production } = options;
  const random = options.random ?? randomPassword;
  const passwords = {};
  const fromEnv = [];
  const randomized = [];
  const problems = [];
  const missing = [];
  for (const role of Object.keys(SEED_PASSWORD_ENV)) {
    const key = SEED_PASSWORD_ENV[role];
    const supplied = read2(source, key);
    if (supplied) {
      if (production) {
        if (PUBLIC_DEMO_PASSWORDS.has(supplied.toLowerCase())) {
          problems.push(`${key} is a public demo password \u2014 choose a private one before deploying`);
          continue;
        }
        if (supplied.length < MIN_PROD_PASSWORD_LENGTH) {
          problems.push(`${key} must be at least ${MIN_PROD_PASSWORD_LENGTH} characters in production`);
          continue;
        }
      }
      passwords[role] = supplied;
      fromEnv.push(role);
      continue;
    }
    if (role === "customer") {
      passwords[role] = DEMO_PASSWORDS.customer;
      continue;
    }
    if (!production) {
      passwords[role] = DEMO_PASSWORDS[role];
      continue;
    }
    if (role === "customer2") {
      passwords[role] = random();
      randomized.push(role);
      continue;
    }
    missing.push(key);
  }
  if (missing.length) {
    problems.push(
      `Production seeding needs private staff passwords: ${missing.join(", ")}. Set them in the deployment environment (see README \u2192 Environment variables) or set SEED_ON_START=false.`
    );
  }
  if (problems.length) {
    throw new SeedCredentialError(
      ["Refusing to seed accounts with public or missing credentials.", ...problems].join(" "),
      missing
    );
  }
  return { passwords, fromEnv, randomized };
}

// server/store/memory.ts
var import_node_crypto4 = require("node:crypto");
var id = () => (0, import_node_crypto4.randomUUID)();
var clone = (value) => value === void 0 ? value : structuredClone(value);
var MemoryStore = class {
  kind = "memory";
  users = [];
  addresses = [];
  menuItems = [];
  toppings = [];
  coupons = [];
  orders = [];
  orderItems = [];
  orderEvents = [];
  payments = [];
  favorites = [];
  loyalty = [];
  stockLedger = [];
  async init() {
  }
  async reset() {
    this.users = [];
    this.addresses = [];
    this.menuItems = [];
    this.toppings = [];
    this.coupons = [];
    this.orders = [];
    this.orderItems = [];
    this.orderEvents = [];
    this.payments = [];
    this.favorites = [];
    this.loyalty = [];
    this.stockLedger = [];
  }
  /**
   * Insert-only by default; `force` refreshes the definitions the seed owns.
   * See SeedOptions for exactly which columns each mode may write.
   */
  async seed(input, options = {}) {
    const now = /* @__PURE__ */ new Date();
    const force = options.force === true;
    for (const user of input.users) {
      const existing = this.users.find((candidate) => candidate.email === user.email.toLowerCase());
      if (!existing) {
        this.users.push({
          id: id(),
          name: user.name,
          email: user.email.toLowerCase(),
          passwordHash: user.passwordHash,
          phone: user.phone ?? null,
          role: user.role ?? "CUSTOMER",
          loyaltyPoints: user.loyaltyPoints ?? 0,
          createdAt: now
        });
        continue;
      }
      if (force) existing.passwordHash = user.passwordHash;
    }
    for (const item2 of input.menuItems) {
      const existing = this.menuItems.find((candidate) => candidate.slug === item2.slug);
      if (!existing) {
        this.menuItems.push({ ...clone(item2), id: id(), createdAt: now });
        continue;
      }
      if (!force) continue;
      const { available, stock, id: existingId, createdAt } = existing;
      Object.assign(existing, clone(item2), { id: existingId, createdAt, available, stock });
    }
    for (const topping of input.toppings) {
      const existing = this.toppings.find((candidate) => candidate.name === topping.name);
      if (!existing) {
        this.toppings.push({ ...clone(topping), id: id() });
        continue;
      }
      if (!force) continue;
      existing.price = topping.price;
      existing.type = topping.type;
    }
    for (const coupon of input.coupons) {
      const existing = this.coupons.find((candidate) => candidate.code === coupon.code);
      if (!existing) {
        this.coupons.push({ ...clone(coupon), usedCount: 0, createdAt: now });
        continue;
      }
      if (!force) continue;
      const { usedCount, createdAt } = existing;
      Object.assign(existing, clone(coupon), { usedCount, createdAt });
    }
  }
  // ---------------------------------------------------------------- users
  async createUser(input) {
    const user = {
      id: id(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      phone: input.phone ?? null,
      role: input.role ?? "CUSTOMER",
      loyaltyPoints: input.loyaltyPoints ?? 0,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.users.push(user);
    return clone(user);
  }
  async findUserByEmail(email) {
    const found = this.users.find((user) => user.email === email.toLowerCase());
    return found ? clone(found) : null;
  }
  async findUserById(userId) {
    const found = this.users.find((user) => user.id === userId);
    return found ? clone(found) : null;
  }
  async listUsers() {
    return this.users.map(clone).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async updateUserRole(userId, role) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) return null;
    user.role = role;
    return clone(user);
  }
  async addLoyaltyPoints(userId, delta, reason, orderId) {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) return 0;
    user.loyaltyPoints = Math.max(0, user.loyaltyPoints + delta);
    this.loyalty.push({ id: id(), userId, delta, reason, orderId: orderId ?? null, createdAt: /* @__PURE__ */ new Date() });
    return user.loyaltyPoints;
  }
  async listLoyalty(userId, limit = 20) {
    return this.loyalty.filter((entry) => entry.userId === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit).map(clone);
  }
  // ------------------------------------------------------------- addresses
  async listAddresses(userId) {
    return this.addresses.filter((address) => address.userId === userId).map(clone);
  }
  async createAddress(userId, input) {
    const address = {
      id: id(),
      userId,
      label: input.label || "Home",
      name: input.name,
      phone: input.phone,
      house: input.house,
      street: input.street,
      area: input.area,
      city: input.city,
      pincode: input.pincode,
      landmark: input.landmark || null,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.addresses.push(address);
    return clone(address);
  }
  async findAddress(addressId) {
    const found = this.addresses.find((address) => address.id === addressId);
    return found ? clone(found) : null;
  }
  async deleteAddress(addressId, userId) {
    const before = this.addresses.length;
    this.addresses = this.addresses.filter(
      (address) => !(address.id === addressId && address.userId === userId)
    );
    return this.addresses.length < before;
  }
  // ----------------------------------------------------------------- menu
  async listMenuItems() {
    return this.menuItems.map(clone);
  }
  async findMenuItem(menuItemId) {
    const found = this.menuItems.find((item2) => item2.id === menuItemId);
    return found ? clone(found) : null;
  }
  async findMenuItemBySlug(slug) {
    const found = this.menuItems.find((item2) => item2.slug === slug);
    return found ? clone(found) : null;
  }
  async createMenuItem(input) {
    const slug = slugify(input.name);
    const item2 = {
      id: id(),
      slug: this.menuItems.some((existing) => existing.slug === slug) ? `${slug}-${id().slice(0, 4)}` : slug,
      name: input.name,
      description: input.description,
      category: input.category,
      basePrice: input.basePrice,
      image: input.image || "/images/pizza-margherita.svg",
      accent: input.accent || "brand",
      veg: input.veg,
      spicy: input.spicy ?? 0,
      tags: input.tags ?? [],
      available: input.available ?? true,
      stock: input.stock ?? 50,
      calories: input.calories ?? 0,
      rating: 4.5,
      ratingCount: 0,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.menuItems.push(item2);
    return clone(item2);
  }
  async updateMenuItem(menuItemId, patch) {
    const item2 = this.menuItems.find((candidate) => candidate.id === menuItemId);
    if (!item2) return null;
    Object.assign(item2, {
      ...patch.name !== void 0 ? { name: patch.name } : {},
      ...patch.description !== void 0 ? { description: patch.description } : {},
      ...patch.category !== void 0 ? { category: patch.category } : {},
      ...patch.basePrice !== void 0 ? { basePrice: patch.basePrice } : {},
      ...patch.veg !== void 0 ? { veg: patch.veg } : {},
      ...patch.spicy !== void 0 ? { spicy: patch.spicy } : {},
      ...patch.tags !== void 0 ? { tags: patch.tags } : {},
      ...patch.available !== void 0 ? { available: patch.available } : {},
      ...patch.stock !== void 0 ? { stock: patch.stock } : {},
      ...patch.calories !== void 0 ? { calories: patch.calories } : {},
      ...patch.image !== void 0 ? { image: patch.image } : {},
      ...patch.accent !== void 0 ? { accent: patch.accent } : {}
    });
    return clone(item2);
  }
  async deleteMenuItem(menuItemId) {
    const before = this.menuItems.length;
    this.menuItems = this.menuItems.filter((item2) => item2.id !== menuItemId);
    return this.menuItems.length < before;
  }
  async refreshMenuItemRating(menuItemIds) {
    for (const menuItemId of menuItemIds) {
      const item2 = this.menuItems.find((candidate) => candidate.id === menuItemId);
      if (!item2) continue;
      const ratings = this.orders.filter((order) => order.rating != null).filter(
        (order) => this.orderItems.some((line) => line.orderId === order.id && line.menuItemId === menuItemId)
      ).map((order) => order.rating);
      if (!ratings.length) continue;
      const seeded = item2.ratingCount > 0 ? item2.rating : 0;
      const seededWeight = item2.ratingCount;
      const total = ratings.reduce((sum, value) => sum + value, 0) + seeded * seededWeight;
      const count = ratings.length + seededWeight;
      item2.rating = Math.round(total / count * 10) / 10;
      item2.ratingCount = count;
    }
  }
  // -------------------------------------------------------------- toppings
  async listToppings() {
    return this.toppings.map(clone);
  }
  async findTopping(toppingId) {
    const found = this.toppings.find((topping) => topping.id === toppingId);
    return found ? clone(found) : null;
  }
  async updateTopping(toppingId, patch) {
    const topping = this.toppings.find((candidate) => candidate.id === toppingId);
    if (!topping) return null;
    Object.assign(topping, patch);
    return clone(topping);
  }
  // ----------------------------------------------------------------- stock
  async reserveStock(request) {
    const shortages = [];
    for (const line of request.menuItems) {
      const item2 = this.menuItems.find((candidate) => candidate.id === line.menuItemId);
      if (!item2 || item2.stock < line.quantity) {
        shortages.push({ kind: "menu", id: line.menuItemId, name: item2?.name ?? "Item" });
      }
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId);
      if (!topping || topping.stock < line.quantity) {
        shortages.push({ kind: "topping", id: line.toppingId, name: topping?.name ?? "Topping" });
      }
    }
    if (shortages.length) throw new InsufficientStockError(shortages);
    for (const line of request.menuItems) {
      const item2 = this.menuItems.find((candidate) => candidate.id === line.menuItemId);
      item2.stock -= line.quantity;
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId);
      topping.stock -= line.quantity;
    }
  }
  async releaseStock(request) {
    for (const line of request.menuItems) {
      const item2 = this.menuItems.find((candidate) => candidate.id === line.menuItemId);
      if (item2) item2.stock += line.quantity;
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId);
      if (topping) topping.stock += line.quantity;
    }
  }
  async adjustStock(input) {
    if (input.menuItemId) {
      const item2 = this.menuItems.find((candidate) => candidate.id === input.menuItemId);
      if (item2) item2.stock = Math.max(0, item2.stock + input.delta);
    }
    if (input.toppingId) {
      const topping = this.toppings.find((candidate) => candidate.id === input.toppingId);
      if (topping) topping.stock = Math.max(0, topping.stock + input.delta);
    }
    this.stockLedger.push({
      id: id(),
      menuItemId: input.menuItemId ?? null,
      toppingId: input.toppingId ?? null,
      delta: input.delta,
      reason: input.reason ?? "manual-adjustment",
      orderId: input.orderId ?? null,
      createdAt: /* @__PURE__ */ new Date()
    });
  }
  async listStockLedger(limit = 50) {
    return this.stockLedger.slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit).map(clone);
  }
  // --------------------------------------------------------------- coupons
  async listCoupons() {
    return this.coupons.map(clone);
  }
  async findCouponByCode(code) {
    const found = this.coupons.find((coupon) => coupon.code === code.toUpperCase());
    return found ? clone(found) : null;
  }
  async createCoupon(input) {
    const coupon = {
      code: input.code.toUpperCase(),
      description: input.description,
      type: input.type,
      value: input.value,
      minSubtotal: input.minSubtotal ?? 0,
      maxDiscount: input.maxDiscount ?? null,
      active: input.active ?? true,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      usageLimit: input.usageLimit ?? 0,
      usedCount: 0,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.coupons = this.coupons.filter((existing) => existing.code !== coupon.code);
    this.coupons.push(coupon);
    return clone(coupon);
  }
  async updateCoupon(code, patch) {
    const coupon = this.coupons.find((candidate) => candidate.code === code.toUpperCase());
    if (!coupon) return null;
    Object.assign(coupon, {
      ...patch.description !== void 0 ? { description: patch.description } : {},
      ...patch.type !== void 0 ? { type: patch.type } : {},
      ...patch.value !== void 0 ? { value: patch.value } : {},
      ...patch.minSubtotal !== void 0 ? { minSubtotal: patch.minSubtotal } : {},
      ...patch.maxDiscount !== void 0 ? { maxDiscount: patch.maxDiscount ?? null } : {},
      ...patch.active !== void 0 ? { active: patch.active } : {},
      ...patch.expiresAt !== void 0 ? { expiresAt: patch.expiresAt ? new Date(patch.expiresAt) : null } : {},
      ...patch.usageLimit !== void 0 ? { usageLimit: patch.usageLimit } : {}
    });
    return clone(coupon);
  }
  async incrementCouponUsage(code) {
    const coupon = this.coupons.find((candidate) => candidate.code === code.toUpperCase());
    if (coupon) coupon.usedCount += 1;
  }
  // ---------------------------------------------------------------- orders
  async createOrder(input) {
    if (input.idempotencyKey) {
      const existing = this.orders.find((order2) => order2.idempotencyKey === input.idempotencyKey);
      if (existing) throw new DuplicateOrderError(existing.id);
    }
    const now = /* @__PURE__ */ new Date();
    const order = {
      ...input,
      id: input.id ?? id(),
      paymentRef: input.paymentRef ?? null,
      razorpayOrderId: input.razorpayOrderId ?? null,
      rating: input.rating ?? null,
      review: input.review ?? null,
      riderId: input.riderId ?? null,
      riderName: input.riderName ?? null,
      notes: input.notes ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      createdAt: input.createdAt ?? now,
      updatedAt: input.createdAt ?? now
    };
    this.orders.push(order);
    return clone(order);
  }
  async createOrderItems(items) {
    for (const line of items) {
      this.orderItems.push({ ...clone(line), id: id() });
    }
  }
  async addOrderEvent(orderId, status, actorRole, note) {
    this.orderEvents.push({
      id: id(),
      orderId,
      status,
      at: /* @__PURE__ */ new Date(),
      actorRole,
      note: note ?? null
    });
  }
  hydrate(order) {
    return {
      ...clone(order),
      items: this.orderItems.filter((line) => line.orderId === order.id).map(clone),
      events: this.orderEvents.filter((event) => event.orderId === order.id).sort((a, b) => a.at.getTime() - b.at.getTime()).map(clone)
    };
  }
  async findOrderById(orderId) {
    const found = this.orders.find((order) => order.id === orderId);
    return found ? this.hydrate(found) : null;
  }
  async findOrderByCode(code) {
    const found = this.orders.find((order) => order.code === code.toUpperCase());
    return found ? this.hydrate(found) : null;
  }
  async findOrderByIdempotencyKey(key) {
    const found = this.orders.find((order) => order.idempotencyKey === key);
    return found ? this.hydrate(found) : null;
  }
  async findOrderByRazorpayOrderId(razorpayOrderId) {
    const found = this.orders.find((order) => order.razorpayOrderId === razorpayOrderId);
    return found ? this.hydrate(found) : null;
  }
  async listOrders(filter = {}) {
    let rows = this.orders.slice();
    if (filter.status?.length) rows = rows.filter((order) => filter.status.includes(order.status));
    if (filter.userId) rows = rows.filter((order) => order.userId === filter.userId);
    if (filter.riderId !== void 0 && filter.riderId !== null) {
      rows = rows.filter((order) => order.riderId === filter.riderId);
    }
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      rows = rows.filter(
        (order) => order.code.toLowerCase().includes(needle) || (this.users.find((user) => user.id === order.userId)?.email ?? "").toLowerCase().includes(needle)
      );
    }
    rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    if (filter.limit) rows = rows.slice(0, filter.limit);
    return rows.map((order) => this.hydrate(order));
  }
  async listOrdersByUser(userId, limit = 50) {
    return this.listOrders({ userId, limit });
  }
  async updateOrder(orderId, patch) {
    const order = this.orders.find((candidate) => candidate.id === orderId);
    if (!order) return null;
    Object.assign(order, patch, { updatedAt: /* @__PURE__ */ new Date() });
    return this.hydrate(order);
  }
  // -------------------------------------------------------------- payments
  async createPayment(input) {
    const existing = this.payments.find(
      (payment2) => payment2.providerPaymentId === input.providerPaymentId
    );
    if (existing) return clone(existing);
    const payment = { ...clone(input), id: id(), createdAt: /* @__PURE__ */ new Date() };
    this.payments.push(payment);
    return clone(payment);
  }
  async findPaymentByProviderPaymentId(providerPaymentId) {
    const found = this.payments.find((payment) => payment.providerPaymentId === providerPaymentId);
    return found ? clone(found) : null;
  }
  async listPaymentsByOrder(orderId) {
    return this.payments.filter((payment) => payment.orderId === orderId).map(clone);
  }
  // ------------------------------------------------------------- favorites
  async listFavorites(userId) {
    return this.favorites.filter((favorite) => favorite.userId === userId).map((favorite) => favorite.menuItemId);
  }
  async addFavorite(userId, menuItemId) {
    if (this.favorites.some((favorite) => favorite.userId === userId && favorite.menuItemId === menuItemId)) return;
    this.favorites.push({ userId, menuItemId, createdAt: /* @__PURE__ */ new Date() });
  }
  async removeFavorite(userId, menuItemId) {
    this.favorites = this.favorites.filter(
      (favorite) => !(favorite.userId === userId && favorite.menuItemId === menuItemId)
    );
  }
  // ----------------------------------------------------------------- stats
  async stats(since) {
    const rows = this.orders.filter((order) => order.createdAt >= since);
    const paid = rows.filter((order) => order.status !== "CANCELLED");
    const revenue = paid.reduce((sum, order) => sum + order.total, 0);
    const statusBreakdown = ["PLACED", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map((status) => ({ status, count: rows.filter((order) => order.status === status).length })).filter((entry) => entry.count > 0);
    const byDay = /* @__PURE__ */ new Map();
    for (const order of paid) {
      const day = order.createdAt.toISOString().slice(0, 10);
      const entry = byDay.get(day) ?? { revenue: 0, orders: 0 };
      entry.revenue += order.total;
      entry.orders += 1;
      byDay.set(day, entry);
    }
    const itemTotals = /* @__PURE__ */ new Map();
    for (const order of paid) {
      for (const line of this.orderItems.filter((candidate) => candidate.orderId === order.id)) {
        const entry = itemTotals.get(line.name) ?? { quantity: 0, revenue: 0 };
        entry.quantity += line.quantity;
        entry.revenue += line.lineTotal;
        itemTotals.set(line.name, entry);
      }
    }
    return {
      range: `${Math.round((Date.now() - since.getTime()) / 864e5)}d`,
      revenue,
      orders: rows.length,
      averageOrderValue: paid.length ? Math.round(revenue / paid.length) : 0,
      cancelled: rows.filter((order) => order.status === "CANCELLED").length,
      statusBreakdown,
      revenueByDay: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, entry]) => ({ day, ...entry })),
      topItems: [...itemTotals.entries()].map(([name, entry]) => ({ name, ...entry })).sort((a, b) => b.quantity - a.quantity).slice(0, 6),
      newUsers: this.users.filter((user) => user.createdAt >= since).length
    };
  }
  async reviews(limit = 12) {
    return this.orders.filter((order) => order.rating != null).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, limit).map((order) => ({
      orderId: order.id,
      code: order.code,
      stars: order.rating,
      comment: order.review,
      customerName: this.users.find((user) => user.id === order.userId)?.name ?? "Guest",
      createdAt: order.updatedAt
    }));
  }
};
function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
}

// server/store/postgres.ts
var import_node_crypto5 = require("node:crypto");
var id2 = () => (0, import_node_crypto5.randomUUID)();
var mapUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash,
  phone: row.phone,
  role: row.role,
  loyaltyPoints: Number(row.loyalty_points),
  createdAt: new Date(row.created_at)
});
var mapAddress = (row) => ({
  id: row.id,
  userId: row.user_id,
  label: row.label,
  name: row.name,
  phone: row.phone,
  house: row.house,
  street: row.street,
  area: row.area,
  city: row.city,
  pincode: row.pincode,
  landmark: row.landmark,
  createdAt: new Date(row.created_at)
});
var mapMenuItem = (row) => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  category: row.category,
  basePrice: Number(row.base_price),
  image: row.image,
  accent: row.accent,
  veg: row.veg,
  spicy: Number(row.spicy),
  tags: row.tags ?? [],
  available: row.available,
  stock: Number(row.stock),
  calories: Number(row.calories),
  rating: Number(row.rating),
  ratingCount: Number(row.rating_count),
  createdAt: new Date(row.created_at)
});
var mapTopping = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type,
  price: Number(row.price),
  stock: Number(row.stock),
  available: row.available
});
var mapCoupon = (row) => ({
  code: row.code,
  description: row.description,
  type: row.type,
  value: Number(row.value),
  minSubtotal: Number(row.min_subtotal),
  maxDiscount: row.max_discount === null ? null : Number(row.max_discount),
  active: row.active,
  expiresAt: row.expires_at ? new Date(row.expires_at) : null,
  usageLimit: Number(row.usage_limit),
  usedCount: Number(row.used_count),
  createdAt: new Date(row.created_at)
});
var mapOrder = (row) => ({
  id: row.id,
  code: row.code,
  userId: row.user_id,
  status: row.status,
  fulfilment: row.fulfilment,
  slot: row.slot,
  addressId: row.address_id,
  addressSnapshot: row.address_snapshot ?? null,
  subtotal: Number(row.subtotal),
  discount: Number(row.discount),
  tax: Number(row.tax),
  deliveryFee: Number(row.delivery_fee),
  total: Number(row.total),
  pointsRedeemed: Number(row.points_redeemed),
  pointsEarned: Number(row.points_earned),
  couponCode: row.coupon_code,
  paymentMethod: row.payment_method,
  paymentStatus: row.payment_status,
  paymentRef: row.payment_ref,
  razorpayOrderId: row.razorpay_order_id,
  rating: row.rating === null ? null : Number(row.rating),
  review: row.review,
  deliveryPin: row.delivery_pin,
  riderId: row.rider_id,
  riderName: row.rider_name,
  notes: row.notes,
  idempotencyKey: row.idempotency_key,
  createdAt: new Date(row.created_at),
  updatedAt: new Date(row.updated_at)
});
var mapOrderItem = (row) => ({
  id: row.id,
  orderId: row.order_id,
  menuItemId: row.menu_item_id,
  name: row.name,
  image: row.image,
  category: row.category,
  quantity: Number(row.quantity),
  unitPrice: Number(row.unit_price),
  lineTotal: Number(row.line_total),
  sizeId: row.size_id ?? null,
  crustId: row.crust_id ?? null,
  halfName: row.half_name ?? null,
  halfOfItemId: row.half_of_item_id ?? null,
  toppings: row.toppings ?? [],
  note: row.note ?? null
});
var mapOrderEvent = (row) => ({
  id: row.id,
  orderId: row.order_id,
  status: row.status,
  at: new Date(row.at),
  actorRole: row.actor_role,
  note: row.note
});
var mapPayment = (row) => ({
  id: row.id,
  orderId: row.order_id,
  provider: row.provider,
  providerOrderId: row.provider_order_id,
  providerPaymentId: row.provider_payment_id,
  signature: row.signature,
  amount: Number(row.amount),
  status: row.status,
  method: row.method,
  createdAt: new Date(row.created_at)
});
var PostgresStore = class {
  kind = "postgres";
  async init() {
    await query("SELECT 1");
  }
  async reset() {
    await query(
      "TRUNCATE order_events, order_items, payments, orders, favorites, loyalty_ledger, stock_ledger, addresses, coupons, toppings, menu_items, users RESTART IDENTITY CASCADE"
    );
  }
  /**
   * Insert-only by default; `force` refreshes the definitions the seed owns.
   * See SeedOptions in ./types for exactly which columns each mode may write.
   */
  async seed(input, options = {}) {
    const force = options.force === true;
    await transaction(async (client) => {
      for (const user of input.users) {
        await client.query(
          `INSERT INTO users (id, name, email, password_hash, phone, role, loyalty_points)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [id2(), user.name, user.email.toLowerCase(), user.passwordHash, user.phone ?? null, user.role ?? "CUSTOMER", user.loyaltyPoints ?? 0]
        );
        if (!force) continue;
        await client.query("UPDATE users SET password_hash = $1 WHERE lower(email) = lower($2)", [
          user.passwordHash,
          user.email
        ]);
      }
      for (const item2 of input.menuItems) {
        await client.query(
          `INSERT INTO menu_items (id, slug, name, description, category, base_price, image, accent, veg, spicy, tags, available, stock, calories, rating, rating_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           ON CONFLICT (slug) DO ${force ? "UPDATE" : "NOTHING"}${force ? ` SET
             name = EXCLUDED.name, description = EXCLUDED.description, category = EXCLUDED.category,
             base_price = EXCLUDED.base_price, image = EXCLUDED.image, accent = EXCLUDED.accent,
             veg = EXCLUDED.veg, spicy = EXCLUDED.spicy, tags = EXCLUDED.tags,
             calories = EXCLUDED.calories, rating = EXCLUDED.rating, rating_count = EXCLUDED.rating_count` : ""}`,
          [
            id2(),
            item2.slug,
            item2.name,
            item2.description,
            item2.category,
            item2.basePrice,
            item2.image,
            item2.accent,
            item2.veg,
            item2.spicy,
            item2.tags,
            item2.available,
            item2.stock,
            item2.calories,
            item2.rating,
            item2.ratingCount
          ]
        );
      }
      for (const topping of input.toppings) {
        await client.query(
          `INSERT INTO toppings (id, name, type, price, stock, available)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (name) DO ${force ? "UPDATE SET price = EXCLUDED.price, type = EXCLUDED.type" : "NOTHING"}`,
          [id2(), topping.name, topping.type, topping.price, topping.stock, topping.available]
        );
      }
      for (const coupon of input.coupons) {
        await client.query(
          `INSERT INTO coupons (code, description, type, value, min_subtotal, max_discount, active, expires_at, usage_limit)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (code) DO ${force ? `UPDATE SET description = EXCLUDED.description, value = EXCLUDED.value,
             min_subtotal = EXCLUDED.min_subtotal, max_discount = EXCLUDED.max_discount, active = EXCLUDED.active` : "NOTHING"}`,
          [
            coupon.code,
            coupon.description,
            coupon.type,
            coupon.value,
            coupon.minSubtotal,
            coupon.maxDiscount,
            coupon.active,
            coupon.expiresAt,
            coupon.usageLimit
          ]
        );
      }
    });
  }
  // ---------------------------------------------------------------- users
  async createUser(input) {
    const row = await queryOne(
      `INSERT INTO users (id, name, email, password_hash, phone, role, loyalty_points)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id2(), input.name, input.email.toLowerCase(), input.passwordHash, input.phone ?? null, input.role ?? "CUSTOMER", input.loyaltyPoints ?? 0]
    );
    return mapUser(row);
  }
  async findUserByEmail(email) {
    const row = await queryOne("SELECT * FROM users WHERE lower(email) = lower($1) LIMIT 1", [email]);
    return row ? mapUser(row) : null;
  }
  async findUserById(userId) {
    const row = await queryOne("SELECT * FROM users WHERE id = $1", [userId]);
    return row ? mapUser(row) : null;
  }
  async listUsers() {
    const rows = await query("SELECT * FROM users ORDER BY created_at DESC");
    return rows.map(mapUser);
  }
  async updateUserRole(userId, role) {
    const row = await queryOne("UPDATE users SET role = $2 WHERE id = $1 RETURNING *", [userId, role]);
    return row ? mapUser(row) : null;
  }
  async addLoyaltyPoints(userId, delta, reason, orderId) {
    return transaction(async (client) => {
      const result = await client.query(
        "UPDATE users SET loyalty_points = GREATEST(0, loyalty_points + $2) WHERE id = $1 RETURNING loyalty_points",
        [userId, delta]
      );
      if (!result.rowCount) return 0;
      await client.query(
        "INSERT INTO loyalty_ledger (id, user_id, delta, reason, order_id) VALUES ($1,$2,$3,$4,$5)",
        [id2(), userId, delta, reason, orderId ?? null]
      );
      return Number(result.rows[0].loyalty_points);
    });
  }
  async listLoyalty(userId, limit = 20) {
    const rows = await query(
      "SELECT * FROM loyalty_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2",
      [userId, limit]
    );
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      delta: Number(row.delta),
      reason: row.reason,
      orderId: row.order_id,
      createdAt: new Date(row.created_at)
    }));
  }
  // ------------------------------------------------------------- addresses
  async listAddresses(userId) {
    const rows = await query("SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at ASC", [userId]);
    return rows.map(mapAddress);
  }
  async createAddress(userId, input) {
    const row = await queryOne(
      `INSERT INTO addresses (id, user_id, label, name, phone, house, street, area, city, pincode, landmark)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        id2(),
        userId,
        input.label || "Home",
        input.name,
        input.phone,
        input.house,
        input.street,
        input.area,
        input.city,
        input.pincode,
        input.landmark || null
      ]
    );
    return mapAddress(row);
  }
  async findAddress(addressId) {
    const row = await queryOne("SELECT * FROM addresses WHERE id = $1", [addressId]);
    return row ? mapAddress(row) : null;
  }
  async deleteAddress(addressId, userId) {
    const rows = await query("DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id", [addressId, userId]);
    return rows.length > 0;
  }
  // ----------------------------------------------------------------- menu
  async listMenuItems() {
    const rows = await query("SELECT * FROM menu_items ORDER BY created_at ASC, name ASC");
    return rows.map(mapMenuItem);
  }
  async findMenuItem(menuItemId) {
    const row = await queryOne("SELECT * FROM menu_items WHERE id = $1", [menuItemId]);
    return row ? mapMenuItem(row) : null;
  }
  async findMenuItemBySlug(slug) {
    const row = await queryOne("SELECT * FROM menu_items WHERE slug = $1", [slug]);
    return row ? mapMenuItem(row) : null;
  }
  async createMenuItem(input) {
    let slug = slugify(input.name);
    const clash = await queryOne("SELECT id FROM menu_items WHERE slug = $1", [slug]);
    if (clash) slug = `${slug}-${id2().slice(0, 4)}`;
    const row = await queryOne(
      `INSERT INTO menu_items (id, slug, name, description, category, base_price, image, accent, veg, spicy, tags, available, stock, calories)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        id2(),
        slug,
        input.name,
        input.description,
        input.category,
        input.basePrice,
        input.image || "/images/pizza-margherita.svg",
        input.accent || "brand",
        input.veg,
        input.spicy ?? 0,
        input.tags ?? [],
        input.available ?? true,
        input.stock ?? 50,
        input.calories ?? 0
      ]
    );
    return mapMenuItem(row);
  }
  async updateMenuItem(menuItemId, patch) {
    const columns = {
      name: "name",
      description: "description",
      category: "category",
      basePrice: "base_price",
      image: "image",
      accent: "accent",
      veg: "veg",
      spicy: "spicy",
      tags: "tags",
      available: "available",
      stock: "stock",
      calories: "calories"
    };
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = patch[key];
      if (value !== void 0) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) {
      return this.findMenuItem(menuItemId);
    }
    values.push(menuItemId);
    const row = await queryOne(
      `UPDATE menu_items SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
      values
    );
    return row ? mapMenuItem(row) : null;
  }
  async deleteMenuItem(menuItemId) {
    const rows = await query("DELETE FROM menu_items WHERE id = $1 RETURNING id", [menuItemId]);
    return rows.length > 0;
  }
  async refreshMenuItemRating(menuItemIds) {
    if (!menuItemIds.length) return;
    await query(
      `UPDATE menu_items m SET
         rating = ROUND(agg.avg_rating::numeric, 1),
         rating_count = agg.rating_count
       FROM (
         SELECT oi.menu_item_id, AVG(o.rating)::numeric AS avg_rating, COUNT(*)::int AS rating_count
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.rating IS NOT NULL AND oi.menu_item_id = ANY($1::text[])
         GROUP BY oi.menu_item_id
       ) agg
       WHERE m.id = agg.menu_item_id`,
      [menuItemIds]
    );
  }
  // -------------------------------------------------------------- toppings
  async listToppings() {
    const rows = await query("SELECT * FROM toppings ORDER BY price ASC, name ASC");
    return rows.map(mapTopping);
  }
  async findTopping(toppingId) {
    const row = await queryOne("SELECT * FROM toppings WHERE id = $1", [toppingId]);
    return row ? mapTopping(row) : null;
  }
  async updateTopping(toppingId, patch) {
    const sets = [];
    const values = [];
    for (const key of ["name", "type", "price", "stock", "available"]) {
      const value = patch[key];
      if (value !== void 0) {
        values.push(value);
        sets.push(`${key} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findTopping(toppingId);
    values.push(toppingId);
    const row = await queryOne(
      `UPDATE toppings SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
      values
    );
    return row ? mapTopping(row) : null;
  }
  // ----------------------------------------------------------------- stock
  async reserveStock(request) {
    await transaction(async (client) => {
      const shortages = [];
      for (const line of request.menuItems) {
        const result = await client.query(
          "UPDATE menu_items SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING id, name",
          [line.menuItemId, line.quantity]
        );
        if (!result.rowCount) {
          const row = await client.query("SELECT name FROM menu_items WHERE id = $1", [line.menuItemId]);
          shortages.push({ kind: "menu", id: line.menuItemId, name: row.rows[0]?.name ?? "Item" });
        }
      }
      for (const line of request.toppings) {
        const result = await client.query(
          "UPDATE toppings SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING id, name",
          [line.toppingId, line.quantity]
        );
        if (!result.rowCount) {
          const row = await client.query("SELECT name FROM toppings WHERE id = $1", [line.toppingId]);
          shortages.push({ kind: "topping", id: line.toppingId, name: row.rows[0]?.name ?? "Topping" });
        }
      }
      if (shortages.length) {
        throw new InsufficientStockError(shortages);
      }
      for (const line of request.menuItems) {
        await client.query(
          "INSERT INTO stock_ledger (id, menu_item_id, delta, reason) VALUES ($1,$2,$3,$4)",
          [id2(), line.menuItemId, -line.quantity, "order-reserved"]
        );
      }
      for (const line of request.toppings) {
        await client.query(
          "INSERT INTO stock_ledger (id, topping_id, delta, reason) VALUES ($1,$2,$3,$4)",
          [id2(), line.toppingId, -line.quantity, "order-reserved"]
        );
      }
    });
  }
  async releaseStock(request) {
    await transaction(async (client) => {
      for (const line of request.menuItems) {
        await client.query("UPDATE menu_items SET stock = stock + $2 WHERE id = $1", [line.menuItemId, line.quantity]);
        await client.query(
          "INSERT INTO stock_ledger (id, menu_item_id, delta, reason) VALUES ($1,$2,$3,$4)",
          [id2(), line.menuItemId, line.quantity, "order-released"]
        );
      }
      for (const line of request.toppings) {
        await client.query("UPDATE toppings SET stock = stock + $2 WHERE id = $1", [line.toppingId, line.quantity]);
        await client.query(
          "INSERT INTO stock_ledger (id, topping_id, delta, reason) VALUES ($1,$2,$3,$4)",
          [id2(), line.toppingId, line.quantity, "order-released"]
        );
      }
    });
  }
  async adjustStock(input) {
    await transaction(async (client) => {
      if (input.menuItemId) {
        await client.query("UPDATE menu_items SET stock = GREATEST(0, stock + $2) WHERE id = $1", [
          input.menuItemId,
          input.delta
        ]);
      }
      if (input.toppingId) {
        await client.query("UPDATE toppings SET stock = GREATEST(0, stock + $2) WHERE id = $1", [
          input.toppingId,
          input.delta
        ]);
      }
      await client.query(
        "INSERT INTO stock_ledger (id, menu_item_id, topping_id, delta, reason, order_id) VALUES ($1,$2,$3,$4,$5,$6)",
        [id2(), input.menuItemId ?? null, input.toppingId ?? null, input.delta, input.reason ?? "manual-adjustment", input.orderId ?? null]
      );
    });
  }
  async listStockLedger(limit = 50) {
    const rows = await query("SELECT * FROM stock_ledger ORDER BY created_at DESC LIMIT $1", [limit]);
    return rows.map((row) => ({
      id: row.id,
      menuItemId: row.menu_item_id,
      toppingId: row.topping_id,
      delta: Number(row.delta),
      reason: row.reason,
      orderId: row.order_id,
      createdAt: new Date(row.created_at)
    }));
  }
  // --------------------------------------------------------------- coupons
  async listCoupons() {
    const rows = await query("SELECT * FROM coupons ORDER BY created_at ASC");
    return rows.map(mapCoupon);
  }
  async findCouponByCode(code) {
    const row = await queryOne("SELECT * FROM coupons WHERE code = $1", [code.toUpperCase()]);
    return row ? mapCoupon(row) : null;
  }
  async createCoupon(input) {
    const row = await queryOne(
      `INSERT INTO coupons (code, description, type, value, min_subtotal, max_discount, active, expires_at, usage_limit)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description, type = EXCLUDED.type,
         value = EXCLUDED.value, min_subtotal = EXCLUDED.min_subtotal, max_discount = EXCLUDED.max_discount,
         active = EXCLUDED.active, expires_at = EXCLUDED.expires_at, usage_limit = EXCLUDED.usage_limit
       RETURNING *`,
      [
        input.code.toUpperCase(),
        input.description,
        input.type,
        input.value,
        input.minSubtotal ?? 0,
        input.maxDiscount ?? null,
        input.active ?? true,
        input.expiresAt ?? null,
        input.usageLimit ?? 0
      ]
    );
    return mapCoupon(row);
  }
  async updateCoupon(code, patch) {
    const columns = {
      description: "description",
      type: "type",
      value: "value",
      minSubtotal: "min_subtotal",
      maxDiscount: "max_discount",
      active: "active",
      expiresAt: "expires_at",
      usageLimit: "usage_limit"
    };
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = patch[key];
      if (value !== void 0) {
        values.push(value === "" ? null : value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findCouponByCode(code);
    values.push(code.toUpperCase());
    const row = await queryOne(
      `UPDATE coupons SET ${sets.join(", ")} WHERE code = $${values.length} RETURNING *`,
      values
    );
    return row ? mapCoupon(row) : null;
  }
  async incrementCouponUsage(code) {
    await query("UPDATE coupons SET used_count = used_count + 1 WHERE code = $1", [code.toUpperCase()]);
  }
  // ---------------------------------------------------------------- orders
  async createOrder(input) {
    try {
      const row = await queryOne(
        `INSERT INTO orders (id, code, user_id, status, fulfilment, slot, address_id, address_snapshot,
            subtotal, discount, tax, delivery_fee, total, points_redeemed, points_earned, coupon_code,
            payment_method, payment_status, payment_ref, razorpay_order_id, rating, review, delivery_pin,
            rider_id, rider_name, notes, idempotency_key, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,
            COALESCE($28::timestamptz, now()), COALESCE($28::timestamptz, now()))
         RETURNING *`,
        [
          input.id ?? id2(),
          input.code,
          input.userId,
          input.status,
          input.fulfilment,
          input.slot,
          input.addressId,
          input.addressSnapshot ? JSON.stringify(input.addressSnapshot) : null,
          input.subtotal,
          input.discount,
          input.tax,
          input.deliveryFee,
          input.total,
          input.pointsRedeemed,
          input.pointsEarned,
          input.couponCode,
          input.paymentMethod,
          input.paymentStatus,
          input.paymentRef ?? null,
          input.razorpayOrderId ?? null,
          input.rating ?? null,
          input.review ?? null,
          input.deliveryPin,
          input.riderId ?? null,
          input.riderName ?? null,
          input.notes ?? null,
          input.idempotencyKey ?? null,
          input.createdAt ?? null
        ]
      );
      return mapOrder(row);
    } catch (error) {
      if (error.code === "23505" && input.idempotencyKey) {
        const existing = await this.findOrderByIdempotencyKey(input.idempotencyKey);
        if (existing) throw new DuplicateOrderError(existing.id);
      }
      throw error;
    }
  }
  async createOrderItems(items) {
    if (!items.length) return;
    const columns = 15;
    const placeholders = [];
    const values = [];
    items.forEach((line, index) => {
      const offset = index * columns;
      placeholders.push(
        `($${offset + 1},$${offset + 2},$${offset + 3},$${offset + 4},$${offset + 5},$${offset + 6},$${offset + 7},$${offset + 8},$${offset + 9},$${offset + 10},$${offset + 11},$${offset + 12},$${offset + 13},$${offset + 14}::jsonb,$${offset + 15})`
      );
      values.push(
        id2(),
        line.orderId,
        line.menuItemId,
        line.name,
        line.image,
        line.category,
        line.quantity,
        line.unitPrice,
        line.lineTotal,
        line.sizeId,
        line.crustId,
        line.halfName,
        line.halfOfItemId,
        JSON.stringify(line.toppings ?? []),
        line.note
      );
    });
    await query(
      `INSERT INTO order_items (id, order_id, menu_item_id, name, image, category, quantity, unit_price, line_total, size_id, crust_id, half_name, half_of_item_id, toppings, note)
       VALUES ${placeholders}`,
      values
    );
  }
  async addOrderEvent(orderId, status, actorRole, note) {
    await query("INSERT INTO order_events (id, order_id, status, actor_role, note) VALUES ($1,$2,$3,$4,$5)", [
      id2(),
      orderId,
      status,
      actorRole,
      note ?? null
    ]);
  }
  async hydrate(orders) {
    if (!orders.length) return [];
    const ids = orders.map((order) => order.id);
    const itemRows = await query("SELECT * FROM order_items WHERE order_id = ANY($1::text[]) ORDER BY id ASC", [ids]);
    const eventRows = await query("SELECT * FROM order_events WHERE order_id = ANY($1::text[]) ORDER BY at ASC", [ids]);
    const items = itemRows.map(mapOrderItem);
    const events = eventRows.map(mapOrderEvent);
    return orders.map((order) => ({
      ...order,
      items: items.filter((line) => line.orderId === order.id),
      events: events.filter((event) => event.orderId === order.id)
    }));
  }
  async findOrderById(orderId) {
    const rows = await query("SELECT * FROM orders WHERE id = $1", [orderId]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }
  async findOrderByCode(code) {
    const rows = await query("SELECT * FROM orders WHERE code = $1", [code.toUpperCase()]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }
  async findOrderByIdempotencyKey(key) {
    const rows = await query("SELECT * FROM orders WHERE idempotency_key = $1", [key]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }
  async findOrderByRazorpayOrderId(razorpayOrderId) {
    const rows = await query("SELECT * FROM orders WHERE razorpay_order_id = $1 LIMIT 1", [razorpayOrderId]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }
  async listOrders(filter = {}) {
    const conditions = [];
    const values = [];
    if (filter.status?.length) {
      values.push(filter.status);
      conditions.push(`o.status = ANY($${values.length}::text[])`);
    }
    if (filter.userId) {
      values.push(filter.userId);
      conditions.push(`o.user_id = $${values.length}`);
    }
    if (filter.riderId) {
      values.push(filter.riderId);
      conditions.push(`o.rider_id = $${values.length}`);
    }
    if (filter.search) {
      values.push(`%${filter.search}%`);
      conditions.push(`(o.code ILIKE $${values.length} OR u.email ILIKE $${values.length} OR u.name ILIKE $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = filter.limit ? `LIMIT ${Math.trunc(filter.limit)}` : "";
    const rows = await query(
      `SELECT o.* FROM orders o JOIN users u ON u.id = o.user_id ${where} ORDER BY o.created_at DESC ${limit}`,
      values
    );
    return this.hydrate(rows.map(mapOrder));
  }
  async listOrdersByUser(userId, limit = 50) {
    return this.listOrders({ userId, limit });
  }
  async updateOrder(orderId, patch) {
    const columns = {
      status: "status",
      paymentStatus: "payment_status",
      paymentRef: "payment_ref",
      razorpayOrderId: "razorpay_order_id",
      riderId: "rider_id",
      riderName: "rider_name",
      rating: "rating",
      review: "review",
      pointsEarned: "points_earned",
      notes: "notes"
    };
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = patch[key];
      if (value !== void 0) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findOrderById(orderId);
    sets.push("updated_at = now()");
    values.push(orderId);
    const rows = await query(
      `UPDATE orders SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }
  // -------------------------------------------------------------- payments
  async createPayment(input) {
    const row = await queryOne(
      `INSERT INTO payments (id, order_id, provider, provider_order_id, provider_payment_id, signature, amount, status, method)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (provider_payment_id) DO NOTHING
       RETURNING *`,
      [
        id2(),
        input.orderId,
        input.provider,
        input.providerOrderId,
        input.providerPaymentId,
        input.signature,
        input.amount,
        input.status,
        input.method
      ]
    );
    if (row) return mapPayment(row);
    const existing = await this.findPaymentByProviderPaymentId(input.providerPaymentId);
    return existing;
  }
  async findPaymentByProviderPaymentId(providerPaymentId) {
    const row = await queryOne("SELECT * FROM payments WHERE provider_payment_id = $1", [providerPaymentId]);
    return row ? mapPayment(row) : null;
  }
  async listPaymentsByOrder(orderId) {
    const rows = await query("SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at ASC", [orderId]);
    return rows.map(mapPayment);
  }
  // ------------------------------------------------------------- favorites
  async listFavorites(userId) {
    const rows = await query("SELECT menu_item_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC", [userId]);
    return rows.map((row) => row.menu_item_id);
  }
  async addFavorite(userId, menuItemId) {
    await query(
      "INSERT INTO favorites (user_id, menu_item_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
      [userId, menuItemId]
    );
  }
  async removeFavorite(userId, menuItemId) {
    await query("DELETE FROM favorites WHERE user_id = $1 AND menu_item_id = $2", [userId, menuItemId]);
  }
  // ----------------------------------------------------------------- stats
  async stats(since) {
    const [totals] = await query(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(total) FILTER (WHERE status <> 'CANCELLED'), 0) AS revenue,
              COUNT(*) FILTER (WHERE status <> 'CANCELLED') AS paid,
              COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
       FROM orders WHERE created_at >= $1`,
      [since]
    );
    const statusRows = await query(
      "SELECT status, COUNT(*) AS count FROM orders WHERE created_at >= $1 GROUP BY status ORDER BY count DESC",
      [since]
    );
    const dayRows = await query(
      `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
              COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
       FROM orders WHERE created_at >= $1 AND status <> 'CANCELLED'
       GROUP BY 1 ORDER BY 1 ASC`,
      [since]
    );
    const itemRows = await query(
      `SELECT oi.name, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.status <> 'CANCELLED'
       GROUP BY oi.name ORDER BY quantity DESC LIMIT 6`,
      [since]
    );
    const [userRow] = await query("SELECT COUNT(*) AS count FROM users WHERE created_at >= $1", [since]);
    const paidCount = Number(totals?.paid ?? 0);
    const revenue = Number(totals?.revenue ?? 0);
    return {
      range: `${Math.max(1, Math.round((Date.now() - since.getTime()) / 864e5))}d`,
      revenue,
      orders: Number(totals?.orders ?? 0),
      averageOrderValue: paidCount ? Math.round(revenue / paidCount) : 0,
      cancelled: Number(totals?.cancelled ?? 0),
      statusBreakdown: statusRows.map((row) => ({ status: row.status, count: Number(row.count) })),
      revenueByDay: dayRows.map((row) => ({ day: row.day, revenue: Number(row.revenue), orders: Number(row.orders) })),
      topItems: itemRows.map((row) => ({ name: row.name, quantity: Number(row.quantity), revenue: Number(row.revenue) })),
      newUsers: Number(userRow?.count ?? 0)
    };
  }
  async reviews(limit = 12) {
    const rows = await query(
      `SELECT o.id, o.code, o.rating, o.review, o.updated_at, u.name
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.rating IS NOT NULL
       ORDER BY o.updated_at DESC LIMIT $1`,
      [limit]
    );
    return rows.map((row) => ({
      orderId: row.id,
      code: row.code,
      stars: Number(row.rating),
      comment: row.review,
      customerName: row.name,
      createdAt: new Date(row.updated_at)
    }));
  }
};

// server/store/index.ts
var BCRYPT_ROUNDS = process.env.NODE_ENV === "test" ? 8 : 10;
var store = null;
function resolveStoreKind() {
  const configured = (process.env.DATA_STORE ?? "").toLowerCase();
  if (configured === "memory" || configured === "postgres") return configured;
  return getDatabaseUrl() ? "postgres" : "memory";
}
function getStore() {
  if (store) return store;
  store = resolveStoreKind() === "postgres" ? new PostgresStore() : new MemoryStore();
  return store;
}
async function buildSeedUsers(passwords) {
  const accounts = [
    {
      name: "Aarav Sharma",
      email: DEMO_EMAILS.customer,
      password: passwords.customer,
      role: "CUSTOMER",
      phone: "9876543210",
      loyaltyPoints: 240
    },
    {
      name: "Priya Nair",
      email: DEMO_EMAILS.customer2,
      password: passwords.customer2,
      role: "CUSTOMER",
      phone: "9822001144",
      loyaltyPoints: 80
    },
    {
      name: "Kitchen Crew",
      email: DEMO_EMAILS.kitchen,
      password: passwords.kitchen,
      role: "KITCHEN",
      phone: "9900112233",
      loyaltyPoints: 0
    },
    {
      name: "Rahul the Rider",
      email: DEMO_EMAILS.rider,
      password: passwords.rider,
      role: "RIDER",
      phone: "9812345678",
      loyaltyPoints: 0
    },
    {
      name: "Studio Admin",
      email: DEMO_EMAILS.admin,
      password: passwords.admin,
      role: "ADMIN",
      phone: "9800000000",
      loyaltyPoints: 0
    }
  ];
  return Promise.all(
    accounts.map(async (account) => ({
      name: account.name,
      email: account.email,
      phone: account.phone,
      role: account.role,
      loyaltyPoints: account.loyaltyPoints,
      passwordHash: await import_bcryptjs.default.hash(account.password, BCRYPT_ROUNDS)
    }))
  );
}
function seedCredentials(source = process.env) {
  return resolveSeedPasswords(source, { production: env.nodeEnv === "production" });
}
async function buildSeed(credentials = seedCredentials()) {
  return { ...buildSeedInput(), users: await buildSeedUsers(credentials.passwords) };
}
async function ensureSeeded(target = getStore(), options = {}) {
  const credentials = seedCredentials();
  const seed = await buildSeed(credentials);
  await target.seed(seed, options);
  logger.info("store seeded", {
    store: target.kind,
    force: Boolean(options.force),
    passwordsFromEnv: credentials.fromEnv,
    randomizedPasswords: credentials.randomized
  });
}
async function bootstrapStore() {
  const target = getStore();
  const explicitMemory = (process.env.DATA_STORE ?? "").trim().toLowerCase() === "memory";
  if (env.isProd && target.kind === "memory" && !explicitMemory) {
    throw new Error(
      "DATABASE_URL is not set. Add it to the deployment environment and run `npm run db:seed -- --force` once, or set DATA_STORE=memory explicitly for a throwaway demo deployment."
    );
  }
  await target.init();
  if (!env.enableDemoSeed) {
    logger.info("seed disabled", { store: target.kind, reason: "SEED_ON_START" });
    return target;
  }
  if (target.kind === "memory") {
    await ensureSeeded(target);
    await seedDemoActivity(target);
    return target;
  }
  const existing = await target.listUsers();
  if (existing.length > 0) {
    logger.info("seed skipped: store already populated", { store: target.kind, users: existing.length });
    return target;
  }
  await ensureSeeded(target);
  return target;
}

// server/routes/auth.ts
var import_express = require("express");

// shared/validation.ts
var import_zod2 = require("zod");
var sizeIds = Object.keys(SIZES);
var crustIds = Object.keys(CRUSTS);
var passwordSchema = import_zod2.z.string().min(8, "Use at least 8 characters").max(72, "That is too long").regex(/[A-Za-z]/, "Include a letter").regex(/[0-9]/, "Include a number");
var signupSchema = import_zod2.z.object({
  name: import_zod2.z.string().trim().min(2, "Tell us your name").max(60),
  email: import_zod2.z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: import_zod2.z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, "Enter a valid phone number").optional().or(import_zod2.z.literal("")),
  password: passwordSchema
});
var loginSchema = import_zod2.z.object({
  email: import_zod2.z.string().trim().toLowerCase().email("Enter a valid email"),
  password: import_zod2.z.string().min(1, "Password is required")
});
var addressSchema = import_zod2.z.object({
  label: import_zod2.z.string().trim().min(1).max(24).default("Home"),
  name: import_zod2.z.string().trim().min(2, "Receiver name is required").max(60),
  phone: import_zod2.z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, "Enter a valid phone number"),
  house: import_zod2.z.string().trim().min(1, "Flat / house number is required").max(80),
  street: import_zod2.z.string().trim().min(1, "Street is required").max(120),
  area: import_zod2.z.string().trim().min(1, "Area is required").max(120),
  city: import_zod2.z.string().trim().min(2, "City is required").max(80),
  pincode: import_zod2.z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6-digit Indian pincode"),
  landmark: import_zod2.z.string().trim().max(120).optional().or(import_zod2.z.literal(""))
});
var cartLineSchema = import_zod2.z.object({
  menuItemId: import_zod2.z.string().min(1),
  quantity: import_zod2.z.number().int().min(1).max(MAX_ITEM_QUANTITY),
  sizeId: import_zod2.z.enum(sizeIds).optional(),
  crustId: import_zod2.z.enum(crustIds).optional(),
  halfOfItemId: import_zod2.z.string().min(1).nullable().optional(),
  toppingIds: import_zod2.z.array(import_zod2.z.string().min(1)).max(MAX_TOPPINGS_PER_PIZZA).optional(),
  note: import_zod2.z.string().trim().max(140).nullable().optional()
});
var createOrderSchema = import_zod2.z.object({
  items: import_zod2.z.array(cartLineSchema).min(1, "Your cart is empty").max(30),
  fulfilment: import_zod2.z.enum(FULFILMENTS),
  addressId: import_zod2.z.string().min(1).nullable().optional(),
  slot: import_zod2.z.string().min(5, "Pick a time slot"),
  couponCode: import_zod2.z.string().trim().toUpperCase().max(24).nullable().optional(),
  paymentMethod: import_zod2.z.enum(PAYMENT_METHODS),
  pointsToRedeem: import_zod2.z.number().int().min(0).max(1e4).optional(),
  notes: import_zod2.z.string().trim().max(300).nullable().optional(),
  idempotencyKey: import_zod2.z.string().trim().min(8).max(80).optional()
});
var quoteSchema = import_zod2.z.object({
  items: import_zod2.z.array(cartLineSchema).min(1).max(30),
  fulfilment: import_zod2.z.enum(FULFILMENTS),
  couponCode: import_zod2.z.string().trim().toUpperCase().max(24).nullable().optional(),
  pointsToRedeem: import_zod2.z.number().int().min(0).max(1e4).optional(),
  addressId: import_zod2.z.string().min(1).nullable().optional()
});
var ratingSchema = import_zod2.z.object({
  stars: import_zod2.z.number().int().min(1).max(5),
  comment: import_zod2.z.string().trim().max(280).optional().or(import_zod2.z.literal(""))
});
var statusUpdateSchema = import_zod2.z.object({
  status: import_zod2.z.enum(["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
  pin: import_zod2.z.string().regex(/^[0-9]{4}$/, "Enter the 4-digit PIN").optional(),
  note: import_zod2.z.string().trim().max(200).optional()
});
var deliverSchema = import_zod2.z.object({
  pin: import_zod2.z.string().regex(/^[0-9]{4}$/, "Enter the 4-digit delivery PIN")
});
var simulatePaymentSchema = import_zod2.z.object({
  orderId: import_zod2.z.string().min(1),
  outcome: import_zod2.z.enum(["success", "failure"]).default("success")
});
var verifyPaymentSchema = import_zod2.z.object({
  orderId: import_zod2.z.string().min(1),
  razorpayPaymentId: import_zod2.z.string().min(3),
  razorpayOrderId: import_zod2.z.string().min(3),
  razorpaySignature: import_zod2.z.string().min(10)
});
var menuItemSchema = import_zod2.z.object({
  name: import_zod2.z.string().trim().min(2).max(80),
  description: import_zod2.z.string().trim().min(5).max(280),
  category: import_zod2.z.enum(CATEGORIES),
  basePrice: import_zod2.z.number().int().min(29).max(5e3),
  veg: import_zod2.z.boolean(),
  spicy: import_zod2.z.number().int().min(0).max(3).default(0),
  tags: import_zod2.z.array(import_zod2.z.string().trim().min(1).max(20)).max(8).default([]),
  available: import_zod2.z.boolean().default(true),
  stock: import_zod2.z.number().int().min(0).max(9999).default(50),
  calories: import_zod2.z.number().int().min(0).max(5e3).default(0),
  image: import_zod2.z.string().trim().max(200).optional(),
  accent: import_zod2.z.string().trim().max(20).optional()
});
var menuItemUpdateSchema = menuItemSchema.partial();
var couponSchema = import_zod2.z.object({
  code: import_zod2.z.string().trim().toUpperCase().min(3, "At least 3 characters").max(24).regex(/^[A-Z0-9]+$/, "Letters and numbers only"),
  description: import_zod2.z.string().trim().min(3).max(160),
  type: import_zod2.z.enum(["PERCENT", "FLAT"]),
  value: import_zod2.z.number().int().min(1).max(5e3),
  minSubtotal: import_zod2.z.number().int().min(0).max(1e4).default(0),
  maxDiscount: import_zod2.z.number().int().min(0).max(5e3).nullable().optional(),
  active: import_zod2.z.boolean().default(true),
  expiresAt: import_zod2.z.string().datetime().nullable().optional(),
  usageLimit: import_zod2.z.number().int().min(0).max(1e5).optional()
});
var couponUpdateSchema = couponSchema.partial();
var stockUpdateSchema = import_zod2.z.object({
  menuItemId: import_zod2.z.string().min(1).optional(),
  toppingId: import_zod2.z.string().min(1).optional(),
  delta: import_zod2.z.number().int().min(-999).max(999),
  reason: import_zod2.z.string().trim().max(120).optional()
});
var toppingSchema = import_zod2.z.object({
  name: import_zod2.z.string().trim().min(2).max(40),
  type: import_zod2.z.enum(TOPPING_TYPES),
  price: import_zod2.z.number().int().min(0).max(500),
  stock: import_zod2.z.number().int().min(0).max(9999),
  available: import_zod2.z.boolean()
});
var roleUpdateSchema = import_zod2.z.object({
  role: import_zod2.z.enum(ROLES)
});
var paginationSchema = import_zod2.z.object({
  page: import_zod2.z.coerce.number().int().min(1).max(500).default(1),
  pageSize: import_zod2.z.coerce.number().int().min(1).max(48).default(9)
});
var menuQuerySchema = paginationSchema.extend({
  search: import_zod2.z.string().trim().max(60).optional(),
  category: import_zod2.z.enum(["all", ...CATEGORIES]).default("all"),
  diet: import_zod2.z.enum(["all", "veg", "nonveg"]).default("all"),
  sort: import_zod2.z.enum(["popular", "price-asc", "price-desc", "rating"]).default("popular"),
  maxPrice: import_zod2.z.coerce.number().int().min(0).max(5e3).optional()
});

// server/auth.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));
var import_bcryptjs2 = __toESM(require("bcryptjs"));
var hashPassword = (password) => import_bcryptjs2.default.hash(password, BCRYPT_ROUNDS);
var verifyPassword = (password, hash) => import_bcryptjs2.default.compare(password, hash);
function signSession(user) {
  if (!env.authConfigured) throw serviceUnavailable("JWT_SECRET is not configured on the server");
  const payload = { sub: user.id, role: user.role, email: user.email };
  return import_jsonwebtoken.default.sign(payload, env.jwtSecret, { expiresIn: `${env.sessionDays}d`, issuer: "slicecraft" });
}
function readSessionToken(req) {
  const cookie = req.cookies?.[env.cookieName];
  if (typeof cookie === "string" && cookie.length) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}
function setSessionCookie(res, token) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    path: "/",
    maxAge: env.sessionDays * 24 * 60 * 60 * 1e3
  });
}
function clearSessionCookie(res) {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    path: "/"
  });
}
function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    loyaltyPoints: user.loyaltyPoints,
    createdAt: user.createdAt.toISOString()
  };
}
async function resolveSession(req) {
  const token = readSessionToken(req);
  if (!token) return null;
  try {
    const decoded = import_jsonwebtoken.default.verify(token, env.jwtSecret);
    const user = await getStore().findUserById(decoded.sub);
    return user;
  } catch {
    return null;
  }
}
var optionalAuth = async (req, _res, next) => {
  try {
    const user = await resolveSession(req);
    if (user) req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
var requireAuth = async (req, _res, next) => {
  try {
    const user = await resolveSession(req);
    if (!user) throw unauthorized();
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
var requireRole = (...roles) => async (req, _res, next) => {
  try {
    if (!req.user) {
      const user = await resolveSession(req);
      if (!user) throw unauthorized();
      req.user = user;
    }
    if (!roles.includes(req.user.role)) {
      throw forbidden(`This area is for ${roles.map((role) => role.toLowerCase()).join(" / ")} accounts`);
    }
    next();
  } catch (error) {
    next(error);
  }
};

// server/routes/auth.ts
var authRouter = (0, import_express.Router)();
var authLimiter = rateLimit({
  windowMs: 5 * 6e4,
  max: 12,
  keyPrefix: "auth",
  message: "Too many sign-in attempts. Please wait a few minutes."
});
authRouter.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    if (!env.authConfigured) throw serviceUnavailable("Auth is not configured: JWT_SECRET is missing on the server.");
    const input = parse(signupSchema, req.body);
    const store2 = getStore();
    const existing = await store2.findUserByEmail(input.email);
    if (existing) throw conflict("An account with this email already exists. Try signing in.");
    const user = await store2.createUser({
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      passwordHash: await hashPassword(input.password),
      role: "CUSTOMER"
    });
    setSessionCookie(res, signSession(user));
    res.status(201).json({ user: toPublicUser(user) });
  })
);
authRouter.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    if (!env.authConfigured) throw serviceUnavailable("Auth is not configured: JWT_SECRET is missing on the server.");
    const input = parse(loginSchema, req.body);
    const store2 = getStore();
    const user = await store2.findUserByEmail(input.email);
    const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
    if (!user || !valid) throw unauthorized("Invalid email or password");
    setSessionCookie(res, signSession(user));
    res.json({ user: toPublicUser(user) });
  })
);
authRouter.post(
  "/logout",
  asyncHandler(async (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  })
);
authRouter.get(
  "/me",
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: toPublicUser(req.user) });
  })
);
authRouter.get(
  "/me/loyalty",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const [entries, fresh] = await Promise.all([
      store2.listLoyalty(req.user.id, 25),
      store2.findUserById(req.user.id)
    ]);
    res.json({
      points: fresh?.loyaltyPoints ?? req.user.loyaltyPoints,
      entries: entries.map((entry) => ({
        id: entry.id,
        delta: entry.delta,
        reason: entry.reason,
        orderId: entry.orderId,
        createdAt: entry.createdAt.toISOString()
      }))
    });
  })
);

// server/routes/menu.ts
var import_express2 = require("express");
var menuRouter = (0, import_express2.Router)();
var toMenuItemDTO = (item2) => ({
  id: item2.id,
  slug: item2.slug,
  name: item2.name,
  description: item2.description,
  category: item2.category,
  basePrice: item2.basePrice,
  image: item2.image,
  accent: item2.accent,
  veg: item2.veg,
  spicy: item2.spicy,
  tags: item2.tags,
  available: item2.available && item2.stock > 0,
  stock: item2.stock,
  calories: item2.calories,
  rating: item2.rating,
  ratingCount: item2.ratingCount
});
menuRouter.get(
  "/menu",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query2 = parse(menuQuerySchema, req.query);
    const store2 = getStore();
    const all = (await store2.listMenuItems()).map(toMenuItemDTO);
    let filtered = all;
    if (query2.category !== "all") filtered = filtered.filter((item2) => item2.category === query2.category);
    if (query2.diet !== "all") filtered = filtered.filter((item2) => query2.diet === "veg" ? item2.veg : !item2.veg);
    if (query2.maxPrice) filtered = filtered.filter((item2) => item2.basePrice <= query2.maxPrice);
    if (query2.search) {
      const needle = query2.search.toLowerCase();
      filtered = filtered.filter(
        (item2) => item2.name.toLowerCase().includes(needle) || item2.description.toLowerCase().includes(needle) || item2.tags.some((tag) => tag.toLowerCase().includes(needle))
      );
    }
    switch (query2.sort) {
      case "price-asc":
        filtered = [...filtered].sort((a, b) => a.basePrice - b.basePrice);
        break;
      case "price-desc":
        filtered = [...filtered].sort((a, b) => b.basePrice - a.basePrice);
        break;
      case "rating":
        filtered = [...filtered].sort((a, b) => b.rating - a.rating);
        break;
      default:
        filtered = [...filtered].sort(
          (a, b) => Number(b.available) - Number(a.available) || b.ratingCount - a.ratingCount
        );
    }
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query2.pageSize));
    const page = Math.min(query2.page, totalPages);
    const start = (page - 1) * query2.pageSize;
    const items = filtered.slice(start, start + query2.pageSize);
    const body = {
      items,
      page,
      pageSize: query2.pageSize,
      total,
      totalPages,
      categories: Object.keys(CATEGORY_LABELS).map((category) => ({
        id: category,
        label: CATEGORY_LABELS[category],
        count: all.filter((item2) => item2.category === category).length
      }))
    };
    res.json(body);
  })
);
menuRouter.get(
  "/menu/recommended",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const all = (await store2.listMenuItems()).map(toMenuItemDTO);
    const available = all.filter((item2) => item2.available);
    if (!req.user) {
      res.json({ items: [...available].sort((a, b) => b.rating - a.rating).slice(0, 6), reason: "Top rated by our kitchen" });
      return;
    }
    const orders = await store2.listOrdersByUser(req.user.id, 20);
    const orderedIds = new Set(orders.flatMap((order) => order.items.map((line) => line.menuItemId)));
    const categoryScore = /* @__PURE__ */ new Map();
    for (const order of orders) {
      for (const line of order.items) {
        const item2 = all.find((candidate) => candidate.id === line.menuItemId);
        if (!item2) continue;
        categoryScore.set(item2.category, (categoryScore.get(item2.category) ?? 0) + line.quantity);
      }
    }
    if (!orders.length) {
      res.json({ items: [...available].sort((a, b) => b.rating - a.rating).slice(0, 6), reason: "Top rated by our kitchen" });
      return;
    }
    const scored = available.map((item2) => ({
      item: item2,
      score: (categoryScore.get(item2.category) ?? 0) * 2 + (orderedIds.has(item2.id) ? 1 : 0) + item2.rating / 5
    })).sort((a, b) => b.score - a.score).slice(0, 6).map((entry) => entry.item);
    res.json({ items: scored, reason: "Picked from what you loved before" });
  })
);
menuRouter.get(
  "/menu/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const item2 = await store2.findMenuItemBySlug(req.params.slug);
    if (!item2) throw notFound("That pizza is not on the menu");
    const related = (await store2.listMenuItems()).filter((candidate) => candidate.category === item2.category && candidate.id !== item2.id).slice(0, 4).map(toMenuItemDTO);
    res.json({ item: toMenuItemDTO(item2), related });
  })
);
menuRouter.get(
  "/toppings",
  asyncHandler(async (_req, res) => {
    const store2 = getStore();
    const toppings = await store2.listToppings();
    const body = toppings.map((topping) => ({
      id: topping.id,
      name: topping.name,
      type: topping.type,
      price: topping.price,
      stock: topping.stock,
      available: topping.available && topping.stock > 0
    }));
    res.json({ items: body });
  })
);
menuRouter.get(
  "/reviews",
  asyncHandler(async (_req, res) => {
    const store2 = getStore();
    const reviews = await store2.reviews(12);
    res.json({
      items: reviews.map((review) => ({
        orderId: review.orderId,
        code: review.code,
        stars: review.stars,
        comment: review.comment,
        customerName: review.customerName,
        createdAt: review.createdAt.toISOString()
      }))
    });
  })
);
menuRouter.get(
  "/slots",
  asyncHandler(async (_req, res) => {
    const slots = buildSlots(/* @__PURE__ */ new Date());
    res.json({ items: slots.filter((slot) => slot.available), all: slots });
  })
);

// server/routes/profile.ts
var import_express3 = require("express");
var profileRouter = (0, import_express3.Router)();
var toAddressDTO = (address) => ({
  id: address.id,
  label: address.label,
  name: address.name,
  phone: address.phone,
  house: address.house,
  street: address.street,
  area: address.area,
  city: address.city,
  pincode: address.pincode,
  landmark: address.landmark
});
profileRouter.use(requireAuth);
profileRouter.get(
  "/addresses",
  asyncHandler(async (req, res) => {
    const addresses = await getStore().listAddresses(req.user.id);
    res.json({ items: addresses.map(toAddressDTO) });
  })
);
profileRouter.post(
  "/addresses",
  asyncHandler(async (req, res) => {
    const input = parse(addressSchema, req.body);
    const store2 = getStore();
    const existing = await store2.listAddresses(req.user.id);
    if (existing.length >= 8) throw conflict("You can save up to 8 addresses. Delete one first.");
    const address = await store2.createAddress(req.user.id, input);
    res.status(201).json({ address: toAddressDTO(address) });
  })
);
profileRouter.delete(
  "/addresses/:id",
  asyncHandler(async (req, res) => {
    const removed = await getStore().deleteAddress(req.params.id, req.user.id);
    if (!removed) throw notFound("Address not found");
    res.json({ ok: true });
  })
);
profileRouter.get(
  "/favorites",
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const ids = await store2.listFavorites(req.user.id);
    res.json({ items: ids });
  })
);
profileRouter.post(
  "/favorites/:menuItemId",
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const item2 = await store2.findMenuItem(req.params.menuItemId);
    if (!item2) throw notFound("Menu item not found");
    await store2.addFavorite(req.user.id, item2.id);
    res.status(201).json({ items: await store2.listFavorites(req.user.id) });
  })
);
profileRouter.delete(
  "/favorites/:menuItemId",
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    await store2.removeFavorite(req.user.id, req.params.menuItemId);
    res.json({ items: await store2.listFavorites(req.user.id) });
  })
);

// server/routes/orders.ts
var import_express4 = require("express");
var ordersRouter = (0, import_express4.Router)();
var orderLimiter = rateLimit({
  windowMs: 10 * 6e4,
  max: 40,
  keyPrefix: "orders",
  message: "You are placing orders very quickly. Please wait a moment."
});
ordersRouter.post(
  "/orders/quote",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const input = parse(quoteSchema, req.body);
    const priced = await priceCart({
      items: input.items,
      fulfilment: input.fulfilment,
      couponCode: input.couponCode ?? null,
      pointsToRedeem: input.pointsToRedeem ?? 0,
      pointsBalance: req.user?.loyaltyPoints ?? 0
    });
    const lines = priced.lines.map((line) => ({
      key: line.key,
      menuItemId: line.menuItem.id,
      name: line.menuItem.name,
      category: line.menuItem.category,
      image: line.menuItem.image,
      quantity: line.quantity,
      sizeId: line.sizeId,
      crustId: line.crustId,
      halfName: line.halfItem?.name ?? null,
      halfOfItemId: line.halfItem?.id ?? null,
      toppingNames: line.toppings.map((topping) => topping.name),
      toppings: line.toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      note: line.note
    }));
    res.json({
      lines,
      totals: priced.totals,
      coupon: priced.coupon ? { code: priced.coupon.code, description: priced.coupon.description, type: priced.coupon.type, value: priced.coupon.value } : null,
      couponError: priced.couponError
    });
  })
);
ordersRouter.post(
  "/orders",
  requireAuth,
  orderLimiter,
  asyncHandler(async (req, res) => {
    const payload = parse(createOrderSchema, req.body);
    const headerKey = req.header("idempotency-key");
    if (headerKey) payload.idempotencyKey = headerKey.slice(0, 80);
    const result = await createOrderForUser({ user: req.user, payload });
    res.status(result.reused ? 200 : 201).json({
      order: result.order,
      reused: result.reused
    });
  })
);
ordersRouter.get(
  "/orders",
  requireAuth,
  asyncHandler(async (req, res) => {
    const statusParam = typeof req.query.status === "string" ? req.query.status.split(",") : void 0;
    const status = statusParam?.filter(
      (value) => ORDER_STATUSES.includes(value)
    );
    const scope = typeof req.query.scope === "string" ? req.query.scope : void 0;
    if (scope === "kitchen" && !["KITCHEN", "ADMIN"].includes(req.user.role)) {
      throw unprocessable("Kitchen view is restricted");
    }
    if (scope === "rider" && !["RIDER", "ADMIN", "KITCHEN"].includes(req.user.role)) {
      throw unprocessable("Rider view is restricted");
    }
    const orders = await listOrdersForViewer({
      viewer: req.user,
      status: status?.length ? status : void 0,
      scope,
      search: typeof req.query.search === "string" ? req.query.search : void 0,
      limit: Number(req.query.limit ?? 60)
    });
    res.json({ items: orders });
  })
);
ordersRouter.get(
  "/orders/code/:code",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ code: req.params.code, viewer: req.user });
    res.json({ order });
  })
);
ordersRouter.get(
  "/orders/:id/track",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    res.json({
      order,
      live: !["DELIVERED", "CANCELLED"].includes(order.status),
      polledAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  })
);
ordersRouter.get(
  "/orders/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    res.json({ order });
  })
);
ordersRouter.post(
  "/orders/:id/cancel",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await cancelOrder({
      orderId: req.params.id,
      actor: req.user,
      note: typeof req.body?.reason === "string" ? req.body.reason.slice(0, 200) : null
    });
    res.json({ order });
  })
);
ordersRouter.post(
  "/orders/:id/rating",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = parse(ratingSchema, req.body);
    const order = await rateOrder({
      orderId: req.params.id,
      user: req.user,
      stars: input.stars,
      comment: input.comment ?? null
    });
    res.json({ order });
  })
);
ordersRouter.post(
  "/orders/:id/reorder",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    const items = [];
    const skipped = [];
    for (const line of order.items) {
      const menuItem = await store2.findMenuItem(line.menuItemId);
      if (!menuItem || !menuItem.available || menuItem.stock <= 0) {
        skipped.push(line.name);
        continue;
      }
      const toppingIds = [];
      for (const topping of line.toppings) {
        const found = await store2.findTopping(topping.id);
        if (found?.available && found.stock > 0) toppingIds.push(found.id);
      }
      items.push({
        menuItemId: menuItem.id,
        quantity: line.quantity,
        sizeId: line.sizeId ?? void 0,
        crustId: line.crustId ?? void 0,
        toppingIds,
        note: line.note
      });
    }
    if (!items.length) throw unprocessable("Nothing from this order is available right now");
    res.json({ items, skipped });
  })
);

// server/routes/payments.ts
var import_express5 = require("express");

// server/services/razorpay.ts
var import_node_crypto6 = require("node:crypto");
var RAZORPAY_API = "https://api.razorpay.com/v1";
function expectedPaymentSignature(razorpayOrderId, razorpayPaymentId, secret) {
  return (0, import_node_crypto6.createHmac)("sha256", secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
}
function safeEqual(a, b) {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return (0, import_node_crypto6.timingSafeEqual)(bufferA, bufferB);
}
function verifyPaymentSignature(input) {
  const secret = input.secret ?? env.razorpayKeySecret;
  if (!secret) return false;
  if (!input.razorpayOrderId || !input.razorpayPaymentId || !input.razorpaySignature) return false;
  const expected = expectedPaymentSignature(input.razorpayOrderId, input.razorpayPaymentId, secret);
  return safeEqual(expected, input.razorpaySignature);
}
function verifyWebhookSignature(rawBody, signature, secret) {
  const key = secret ?? env.razorpayWebhookSecret;
  if (!key || !signature) return false;
  const expected = (0, import_node_crypto6.createHmac)("sha256", key).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}
function simulatorPaymentId() {
  return `sim_${(0, import_node_crypto6.randomBytes)(9).toString("hex")}`;
}
function simulatorSignature(orderId, paymentId) {
  return (0, import_node_crypto6.createHmac)("sha256", `simulator:${env.jwtSecret}`).update(`${orderId}|${paymentId}`).digest("hex");
}
async function createRazorpayOrder(input) {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw serviceUnavailable("Razorpay keys are not configured");
  }
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString("base64");
  const response = await fetch(`${RAZORPAY_API}/orders`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt,
      payment_capture: 1,
      notes: input.notes ?? {}
    })
  });
  if (!response.ok) {
    const text = await response.text();
    logger.error("razorpay order failed", { status: response.status, body: text.slice(0, 300) });
    throw new HttpError(502, "PAYMENT_PROVIDER_ERROR", "Could not reach the payment gateway. Try cash on delivery or retry.");
  }
  return await response.json();
}

// server/routes/payments.ts
var paymentsRouter = (0, import_express5.Router)();
var paymentLimiter = rateLimit({ windowMs: 5 * 6e4, max: 60, keyPrefix: "payments" });
var simulatorMessage = "Payment simulator \u2014 Razorpay test keys are not configured on this deployment. No real money moves.";
paymentsRouter.get(
  "/payments/config",
  asyncHandler(async (_req, res) => {
    res.json({
      mode: env.paymentsMode,
      keyId: env.paymentsMode === "razorpay" ? env.razorpayKeyId : null,
      message: env.paymentsMode === "razorpay" ? "Razorpay test mode is configured. Use test UPI/card details at checkout." : simulatorMessage
    });
  })
);
paymentsRouter.post(
  "/payments/intent",
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const orderId = typeof req.body?.orderId === "string" ? req.body.orderId : "";
    if (!orderId) throw unprocessable("orderId is required");
    const order = await store2.findOrderById(orderId);
    if (!order) throw notFound("Order not found");
    if (order.userId !== req.user.id) throw forbidden("This order belongs to another account");
    if (order.paymentMethod === "COD") throw conflict("This order is cash on delivery \u2014 no online payment needed");
    if (order.paymentStatus === "PAID") throw conflict("This order is already paid");
    if (order.status === "CANCELLED") throw conflict("This order has been cancelled");
    if (env.paymentsMode === "simulator") {
      const body2 = {
        mode: "simulator",
        orderId: order.id,
        amount: toPaise(order.total),
        currency: "INR",
        keyId: null,
        razorpayOrderId: null,
        message: simulatorMessage
      };
      res.json(body2);
      return;
    }
    let razorpayOrderId = order.razorpayOrderId;
    if (!razorpayOrderId) {
      const created = await createRazorpayOrder({
        amountPaise: toPaise(order.total),
        receipt: order.code,
        notes: { orderId: order.id, code: order.code }
      });
      razorpayOrderId = created.id;
      await store2.updateOrder(order.id, { razorpayOrderId });
    }
    const body = {
      mode: "razorpay",
      orderId: order.id,
      amount: toPaise(order.total),
      currency: "INR",
      keyId: env.razorpayKeyId,
      razorpayOrderId,
      message: "Razorpay test mode \u2014 no real money will be captured."
    };
    res.json(body);
  })
);
paymentsRouter.post(
  "/payments/verify",
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    const input = parse(verifyPaymentSchema, req.body);
    const store2 = getStore();
    const order = await store2.findOrderById(input.orderId);
    if (!order) throw notFound("Order not found");
    if (order.userId !== req.user.id) throw forbidden("This order belongs to another account");
    if (!env.razorpayConfigured) {
      throw conflict("Razorpay is not configured on this deployment \u2014 use the payment simulator.");
    }
    const valid = verifyPaymentSignature({
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature
    });
    if (!valid) {
      logger.warn("invalid payment signature", { orderId: order.id });
      await store2.createPayment({
        orderId: order.id,
        provider: "razorpay",
        providerOrderId: input.razorpayOrderId,
        providerPaymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
        amount: toPaise(order.total),
        status: "FAILED",
        method: order.paymentMethod
      });
      throw unprocessable("We could not verify that payment. No money has been captured \u2014 please try again.");
    }
    if (order.razorpayOrderId && order.razorpayOrderId !== input.razorpayOrderId) {
      throw unprocessable("That payment was made for a different order");
    }
    const existing = await store2.findPaymentByProviderPaymentId(input.razorpayPaymentId);
    if (existing) {
      const fresh2 = await store2.findOrderById(order.id);
      res.json({ order: serializeOrder(fresh2, { viewer: req.user }), duplicate: true });
      return;
    }
    if (order.paymentStatus === "PAID") {
      await store2.createPayment({
        orderId: order.id,
        provider: "razorpay",
        providerOrderId: input.razorpayOrderId,
        providerPaymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
        amount: toPaise(order.total),
        status: "DUPLICATE",
        method: order.paymentMethod
      });
      const fresh2 = await store2.findOrderById(order.id);
      res.json({
        order: serializeOrder(fresh2, { viewer: req.user }),
        duplicate: true,
        message: "This order was already paid. Our team will refund the extra payment."
      });
      return;
    }
    await store2.createPayment({
      orderId: order.id,
      provider: "razorpay",
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
      signature: input.razorpaySignature,
      amount: toPaise(order.total),
      status: "PAID",
      method: order.paymentMethod
    });
    await store2.updateOrder(order.id, { paymentStatus: "PAID", paymentRef: input.razorpayPaymentId });
    await store2.addOrderEvent(order.id, order.status, "SYSTEM", "Payment captured (Razorpay)");
    const fresh = await store2.findOrderById(order.id);
    res.json({ order: serializeOrder(fresh, { viewer: req.user }), duplicate: false });
  })
);
paymentsRouter.post(
  "/payments/simulate",
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    if (env.paymentsMode === "razorpay") {
      throw forbidden("The payment simulator is disabled because Razorpay keys are configured");
    }
    const input = parse(simulatePaymentSchema, req.body);
    const store2 = getStore();
    const order = await store2.findOrderById(input.orderId);
    if (!order) throw notFound("Order not found");
    if (order.userId !== req.user.id) throw forbidden("This order belongs to another account");
    if (order.paymentStatus === "PAID") {
      const fresh2 = await store2.findOrderById(order.id);
      res.json({ order: serializeOrder(fresh2, { viewer: req.user }), duplicate: true });
      return;
    }
    if (order.status === "CANCELLED") throw conflict("This order has been cancelled");
    const paymentId = simulatorPaymentId();
    if (input.outcome === "failure") {
      await store2.createPayment({
        orderId: order.id,
        provider: "simulator",
        providerOrderId: null,
        providerPaymentId: paymentId,
        signature: null,
        amount: toPaise(order.total),
        status: "FAILED",
        method: order.paymentMethod
      });
      await store2.updateOrder(order.id, { paymentStatus: "FAILED" });
      await store2.addOrderEvent(order.id, order.status, "SYSTEM", "Simulated payment failed");
      const fresh2 = await store2.findOrderById(order.id);
      res.status(402).json({
        order: serializeOrder(fresh2, { viewer: req.user }),
        failed: true,
        message: "Simulated payment failed. You can retry or switch to cash on delivery."
      });
      return;
    }
    await store2.createPayment({
      orderId: order.id,
      provider: "simulator",
      providerOrderId: null,
      providerPaymentId: paymentId,
      signature: simulatorSignature(order.id, paymentId),
      amount: toPaise(order.total),
      status: "PAID",
      method: order.paymentMethod
    });
    await store2.updateOrder(order.id, { paymentStatus: "PAID", paymentRef: paymentId });
    await store2.addOrderEvent(order.id, order.status, "SYSTEM", "Payment captured (simulator)");
    const fresh = await store2.findOrderById(order.id);
    res.json({ order: serializeOrder(fresh, { viewer: req.user }), simulated: true });
  })
);
var razorpayWebhookHandler = asyncHandler(async (req, res) => {
  if (!env.razorpayWebhookSecret) {
    res.status(503).json({ error: { code: "UNAVAILABLE", message: "Webhook secret is not configured" } });
    return;
  }
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : typeof req.body === "string" ? req.body : "";
  const signature = req.header("x-razorpay-signature");
  if (!verifyWebhookSignature(raw, signature)) {
    logger.warn("webhook signature rejected");
    res.status(400).json({ error: { code: "BAD_SIGNATURE", message: "Invalid webhook signature" } });
    return;
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    res.status(400).json({ error: { code: "BAD_PAYLOAD", message: "Invalid JSON" } });
    return;
  }
  const store2 = getStore();
  const event = payload.event ?? "";
  const entity = payload.payload?.payment?.entity;
  if (!entity?.id) {
    res.json({ ok: true, ignored: true });
    return;
  }
  const orderId = entity.notes?.orderId;
  const order = (orderId ? await store2.findOrderById(orderId) : null) ?? (entity.order_id ? await store2.findOrderByRazorpayOrderId(entity.order_id) : null);
  if (!order) {
    logger.warn("webhook for unknown order", { razorpayOrderId: entity.order_id });
    res.json({ ok: true, ignored: true });
    return;
  }
  const alreadyRecorded = await store2.findPaymentByProviderPaymentId(entity.id);
  if (alreadyRecorded) {
    res.json({ ok: true, idempotent: true });
    return;
  }
  if (event === "payment.captured" || event === "order.paid") {
    if (order.paymentStatus === "PAID") {
      await store2.createPayment({
        orderId: order.id,
        provider: "razorpay",
        providerOrderId: entity.order_id ?? null,
        providerPaymentId: entity.id,
        signature: null,
        amount: entity.amount ?? toPaise(order.total),
        status: "DUPLICATE",
        method: order.paymentMethod
      });
      res.json({ ok: true, duplicate: true });
      return;
    }
    await store2.createPayment({
      orderId: order.id,
      provider: "razorpay",
      providerOrderId: entity.order_id ?? null,
      providerPaymentId: entity.id,
      signature: null,
      amount: entity.amount ?? toPaise(order.total),
      status: "PAID",
      method: order.paymentMethod
    });
    await store2.updateOrder(order.id, { paymentStatus: "PAID", paymentRef: entity.id });
    await store2.addOrderEvent(order.id, order.status, "SYSTEM", "Payment captured (webhook)");
    res.json({ ok: true });
    return;
  }
  if (event === "payment.failed") {
    await store2.createPayment({
      orderId: order.id,
      provider: "razorpay",
      providerOrderId: entity.order_id ?? null,
      providerPaymentId: entity.id,
      signature: null,
      amount: entity.amount ?? toPaise(order.total),
      status: "FAILED",
      method: order.paymentMethod
    });
    if (order.paymentStatus !== "PAID") {
      await store2.updateOrder(order.id, { paymentStatus: "FAILED" });
    }
    res.json({ ok: true });
    return;
  }
  res.json({ ok: true, ignored: true });
});

// server/routes/staff.ts
var import_express6 = require("express");
var staffRouter = (0, import_express6.Router)();
staffRouter.use(requireRole("KITCHEN", "RIDER", "ADMIN"));
staffRouter.get(
  "/staff/orders",
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === "rider" ? "rider" : req.query.scope === "kitchen" ? "kitchen" : "all";
    const statusParam = typeof req.query.status === "string" ? req.query.status.split(",") : void 0;
    const status = statusParam?.filter(
      (value) => ORDER_STATUSES.includes(value)
    );
    const orders = await listOrdersForViewer({
      viewer: req.user,
      scope,
      status: status?.length ? status : void 0,
      limit: Number(req.query.limit ?? 80)
    });
    res.json({ items: orders, scope });
  })
);
staffRouter.get(
  "/staff/orders/:id",
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    res.json({ order });
  })
);
staffRouter.post(
  "/staff/orders/:id/status",
  asyncHandler(async (req, res) => {
    const input = parse(statusUpdateSchema, req.body);
    const order = await changeOrderStatus({
      orderId: req.params.id,
      nextStatus: input.status,
      actor: req.user,
      pin: input.pin,
      note: input.note ?? null
    });
    res.json({ order });
  })
);
staffRouter.post(
  "/staff/orders/:id/deliver",
  requireRole("RIDER", "ADMIN"),
  asyncHandler(async (req, res) => {
    const input = parse(deliverSchema, req.body);
    const order = await changeOrderStatus({
      orderId: req.params.id,
      nextStatus: "DELIVERED",
      actor: req.user,
      pin: input.pin,
      note: "Delivery confirmed with PIN"
    });
    res.json({ order });
  })
);
staffRouter.post(
  "/staff/orders/:id/claim",
  asyncHandler(async (req, res) => {
    if (req.user.role === "KITCHEN") throw unprocessable("Kitchen accounts cannot claim deliveries");
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    if (order.status !== "READY") throw unprocessable("Only ready orders can be picked up");
    const updated = await changeOrderStatus({
      orderId: order.id,
      nextStatus: "OUT_FOR_DELIVERY",
      actor: req.user,
      note: "Rider picked up the order"
    });
    res.json({ order: updated });
  })
);

// server/routes/admin.ts
var import_express7 = require("express");
var adminRouter = (0, import_express7.Router)();
adminRouter.use(requireRole("ADMIN"));
adminRouter.get(
  "/admin/stats",
  asyncHandler(async (req, res) => {
    const range = typeof req.query.range === "string" ? req.query.range : "7d";
    const days = range === "90d" ? 90 : range === "30d" ? 30 : 7;
    const since = new Date(Date.now() - days * 864e5);
    const store2 = getStore();
    const [stats, reviews, ledger] = await Promise.all([
      store2.stats(since),
      store2.reviews(8),
      store2.listStockLedger(12)
    ]);
    res.json({
      stats: { ...stats, range },
      reviews: reviews.map((review) => ({
        ...review,
        createdAt: review.createdAt.toISOString()
      })),
      stockLedger: ledger.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString()
      }))
    });
  })
);
adminRouter.get(
  "/admin/users",
  asyncHandler(async (_req, res) => {
    const store2 = getStore();
    const users = await store2.listUsers();
    res.json({
      items: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        loyaltyPoints: user.loyaltyPoints,
        createdAt: user.createdAt.toISOString()
      }))
    });
  })
);
adminRouter.patch(
  "/admin/users/:id/role",
  asyncHandler(async (req, res) => {
    const input = parse(roleUpdateSchema, req.body);
    if (req.params.id === req.user.id) throw unprocessable("You cannot change your own role");
    const updated = await getStore().updateUserRole(req.params.id, input.role);
    if (!updated) throw notFound("User not found");
    res.json({ user: { id: updated.id, role: updated.role, name: updated.name, email: updated.email } });
  })
);
adminRouter.get(
  "/admin/menu",
  asyncHandler(async (_req, res) => {
    const store2 = getStore();
    const items = await store2.listMenuItems();
    res.json({ items: items.map(toMenuItemDTO) });
  })
);
adminRouter.post(
  "/admin/menu",
  asyncHandler(async (req, res) => {
    const input = parse(menuItemSchema, req.body);
    const item2 = await getStore().createMenuItem(input);
    res.status(201).json({ item: toMenuItemDTO(item2) });
  })
);
adminRouter.patch(
  "/admin/menu/:id",
  asyncHandler(async (req, res) => {
    const input = parse(menuItemUpdateSchema, req.body);
    const item2 = await getStore().updateMenuItem(req.params.id, input);
    if (!item2) throw notFound("Menu item not found");
    res.json({ item: toMenuItemDTO(item2) });
  })
);
adminRouter.delete(
  "/admin/menu/:id",
  asyncHandler(async (req, res) => {
    const removed = await getStore().deleteMenuItem(req.params.id);
    if (!removed) throw notFound("Menu item not found");
    res.json({ ok: true });
  })
);
adminRouter.get(
  "/admin/toppings",
  asyncHandler(async (_req, res) => {
    const toppings = await getStore().listToppings();
    res.json({ items: toppings });
  })
);
adminRouter.patch(
  "/admin/toppings/:id",
  asyncHandler(async (req, res) => {
    const input = parse(toppingSchema.partial(), req.body);
    const topping = await getStore().updateTopping(req.params.id, input);
    if (!topping) throw notFound("Topping not found");
    res.json({ topping });
  })
);
adminRouter.post(
  "/admin/stock",
  asyncHandler(async (req, res) => {
    const input = parse(stockUpdateSchema, req.body);
    if (!input.menuItemId && !input.toppingId) throw unprocessable("Pick a menu item or a topping to adjust");
    await getStore().adjustStock(input);
    res.json({ ok: true });
  })
);
adminRouter.get(
  "/admin/stock/ledger",
  asyncHandler(async (_req, res) => {
    const ledger = await getStore().listStockLedger(40);
    res.json({ items: ledger.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })) });
  })
);
adminRouter.get(
  "/admin/coupons",
  asyncHandler(async (_req, res) => {
    const coupons = await getStore().listCoupons();
    res.json({
      items: coupons.map((coupon) => ({
        ...coupon,
        expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
        createdAt: coupon.createdAt.toISOString()
      }))
    });
  })
);
adminRouter.post(
  "/admin/coupons",
  asyncHandler(async (req, res) => {
    const input = parse(couponSchema, req.body);
    const coupon = await getStore().createCoupon(input);
    res.status(201).json({ coupon });
  })
);
adminRouter.patch(
  "/admin/coupons/:code",
  asyncHandler(async (req, res) => {
    const input = parse(couponUpdateSchema, req.body);
    const coupon = await getStore().updateCoupon(req.params.code, input);
    if (!coupon) throw notFound("Coupon not found");
    res.json({ coupon });
  })
);
adminRouter.get(
  "/admin/orders",
  asyncHandler(async (req, res) => {
    const orders = await listOrdersForViewer({
      viewer: req.user,
      scope: "all",
      search: typeof req.query.search === "string" ? req.query.search : void 0,
      limit: Number(req.query.limit ?? 100)
    });
    res.json({ items: orders });
  })
);
adminRouter.get(
  "/admin/orders/:id",
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user });
    res.json({ order });
  })
);
adminRouter.get(
  "/admin/payments/attention",
  asyncHandler(async (_req, res) => {
    const store2 = getStore();
    const orders = await store2.listOrders({ limit: 200 });
    const flagged = [];
    for (const order of orders) {
      const payments = await store2.listPaymentsByOrder(order.id);
      const duplicates = payments.filter((payment) => payment.status === "DUPLICATE");
      const refunds = order.paymentStatus === "REFUND_INITIATED";
      if (duplicates.length || refunds) {
        flagged.push({
          orderId: order.id,
          code: order.code,
          total: order.total,
          paymentStatus: order.paymentStatus,
          duplicatePayments: duplicates.map((payment) => ({
            providerPaymentId: payment.providerPaymentId,
            amount: payment.amount,
            createdAt: payment.createdAt.toISOString()
          })),
          refundNeeded: refunds
        });
      }
    }
    res.json({ items: flagged });
  })
);
adminRouter.post(
  "/admin/coupons/:code/duplicate",
  asyncHandler(async (req, res) => {
    const store2 = getStore();
    const source = await store2.findCouponByCode(req.params.code);
    if (!source) throw notFound("Coupon not found");
    const code = `${source.code}${Math.floor(Math.random() * 90 + 10)}`.slice(0, 24);
    if (await store2.findCouponByCode(code)) throw conflict("That coupon code already exists");
    const coupon = await store2.createCoupon({
      code,
      description: source.description,
      type: source.type,
      value: source.value,
      minSubtotal: source.minSubtotal,
      maxDiscount: source.maxDiscount,
      active: false,
      expiresAt: null,
      usageLimit: source.usageLimit
    });
    res.status(201).json({ coupon });
  })
);

// server/app.ts
var API_VERSION = "1.0.0";
function createApp() {
  const app2 = (0, import_express8.default)();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "geolocation=(self)");
    next();
  });
  app2.post("/api/payments/webhook", import_express8.default.raw({ type: "*/*", limit: "256kb" }), razorpayWebhookHandler);
  app2.use(import_express8.default.json({ limit: "128kb" }));
  app2.use((0, import_cookie_parser.default)());
  app2.use(
    "/api",
    rateLimit({
      windowMs: 6e4,
      max: 600,
      keyPrefix: "global",
      message: "Slow down a little \u2014 too many requests."
    })
  );
  app2.get(
    "/api/health",
    asyncHandler(async (_req, res) => {
      const store2 = getStore();
      let dbOk = null;
      if (store2.kind === "postgres") {
        try {
          await store2.init();
          dbOk = true;
        } catch {
          dbOk = false;
        }
      }
      res.json({
        ok: dbOk === false ? false : true,
        version: API_VERSION,
        store: store2.kind,
        paymentsMode: env.paymentsMode,
        config: {
          database: resolveStoreKind() === "postgres",
          jwt: env.authConfigured,
          razorpay: env.razorpayConfigured,
          razorpayWebhook: Boolean(env.razorpayWebhookSecret)
        },
        time: (/* @__PURE__ */ new Date()).toISOString()
      });
    })
  );
  app2.use("/api/auth", authRouter);
  app2.use("/api", menuRouter);
  app2.use("/api", profileRouter);
  app2.use("/api", ordersRouter);
  app2.use("/api", paymentsRouter);
  app2.use("/api", staffRouter);
  app2.use("/api", adminRouter);
  app2.use("/api", notFoundHandler);
  app2.use(errorHandler);
  return app2;
}

// server/vercel.ts
var app = createApp();
var bootstrap = null;
function ensureBootstrap() {
  if (!bootstrap) {
    bootstrap = bootstrapStore().then(
      () => ({ ok: true }),
      (error) => {
        logger.error("serverless bootstrap failed", { message: error.message });
        return { ok: false, message: error.message };
      }
    );
  }
  return bootstrap;
}
async function handler(req, res) {
  const state = await ensureBootstrap();
  if (!state.ok) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        error: {
          code: "SERVER_NOT_READY",
          message: "The SliceCraft kitchen is starting up. Please try again in a moment."
        }
      })
    );
    return;
  }
  return app(req, res);
}
const __handler = module.exports.default ?? module.exports; module.exports = __handler; module.exports.default = __handler;
