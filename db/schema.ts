import { pgTable, uuid, text, integer, boolean, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";

// ── Utilisateurs ─────────────────────────────────────────────────────────
// passwordHash: vide si le compte vient de Google (authProvider = "google")
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull().default(""),
  authProvider: text("auth_provider").notNull().default("email"), // email | google
  googleSub: text("google_sub"),
  role: text("role").notNull().default("Acheteur"), // Acheteur | Vendeur | Admin
  shopName: text("shop_name"),
  city: text("city").notNull().default("Ouagadougou"),
  avatarUrl: text("avatar_url"), // URL R2 du profil
  suspended: text("suspended"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("users_email_idx").on(t.email)]);

// ── Sessions (jetons d'accès côté serveur) ─────────────────────────────
export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("sessions_token_idx").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);

// ── Réinitialisation du mot de passe (lien envoyé par e-mail via Brevo) ──
// Seul le hash SHA-256 du jeton est stocké ; le jeton en clair n'existe que dans l'e-mail.
export const passwordResets = pgTable("password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("password_resets_token_idx").on(t.tokenHash), index("password_resets_user_idx").on(t.userId)]);

// ── Boutiques ────────────────────────────────────────────────────────────
export const shops = pgTable("shops", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  city: text("city").notNull().default("Ouagadougou"),
  description: text("description"),
  bannerUrl: text("banner_url"), // URL R2 de la bannière
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("shops_name_idx").on(t.name)]);

// ── Produits / annonces ──────────────────────────────────────────────────
// imageKeys: liste des clés R2 (produits/xxx.webp) plutôt que des URLs
export type ProductImages = string[];
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(), // F CFA
  category: text("category").notNull(),
  city: text("city").notNull(),
  stock: integer("stock").notNull().default(1),
  imageKeys: jsonb("image_keys").$type<ProductImages>().notNull().default([]),
  videoUrl: text("video_url"),
  videoPosterUrl: text("video_poster_url"),
  status: text("status").notNull().default("active"), // active | hidden
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("products_shop_idx").on(t.shopId), index("products_category_idx").on(t.category)]);

// ── Commandes ─────────────────────────────────────────────────────────────
export type OrderItem = { productId: string; title: string; price: number; qty: number };
export type OrderDelivery = {
  name: string;
  phone: string;
  city: string;
  quarter: string;
  landmark: string;
  address: string;
  method: "dom" | "ret";
  note: string;
};
export type OrderPayment = {
  provider: "Orange Money" | "Moov Money" | "Wave" | "Cash";
  status: "pending" | "paid" | "refunded";
  ref?: string; // référence CinetPay
  delivery?: OrderDelivery;
};
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  shopId: uuid("shop_id").references(() => shops.id, { onDelete: "set null" }),
  status: text("status").notNull().default("En attente"), // En attente | Confirmée | Annulée | Livrée
  total: integer("total").notNull(),
  items: jsonb("items").$type<OrderItem[]>().notNull(),
  payment: jsonb("payment").$type<OrderPayment>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("orders_user_idx").on(t.userId), index("orders_shop_idx").on(t.shopId)]);

// ── Messagerie ───────────────────────────────────────────────────────────
// La base Neon garde tout l'historique (source de vérité) ; le navigateur
// interroge /api/messages en boucle courte pour afficher les nouveaux messages.
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromUserId: uuid("from_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  toUserId: uuid("to_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  imageUrl: text("image_url"),
  audioUrl: text("audio_url"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("messages_pair_idx").on(t.fromUserId, t.toUserId)]);

// ── Notifications ────────────────────────────────────────────────────────
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notifications_user_idx").on(t.userId)]);
