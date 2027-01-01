import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrderDelivery, OrderItem, OrderPayment } from "@/db/schema";

// Identifiant public (UUID) : jamais d'erreur SQL sur un identifiant mal formé.
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

/** Moyen de paiement accepté par la base (les paiements Mobile Money réels restent à brancher). */
export function normalizeProvider(raw: unknown): OrderPayment["provider"] {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (s.includes("orange")) return "Orange Money";
  if (s.includes("moov")) return "Moov Money";
  if (s.includes("wave")) return "Wave";
  return "Cash";
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Livraison telle qu'envoyée par le checkout : chaînes bornées, méthode dom | ret. */
export function sanitizeDelivery(raw: unknown): OrderDelivery | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  return {
    name: clean(r.name, 120),
    phone: clean(r.phone, 40),
    city: clean(r.city, 80),
    quarter: clean(r.quarter, 120),
    landmark: clean(r.landmark, 160),
    address: clean(r.address, 300),
    method: r.method === "ret" ? "ret" : "dom",
    note: clean(r.note, 500),
  };
}

export type OrderShop = { id: string; name: string; ownerId: string | null };
export type OrderBuyer = { name: string; city: string };

type OrderLike = {
  id: string;
  userId: string;
  shopId: string | null;
  items: OrderItem[];
};

/**
 * Boutique d'une commande : shopId explicite, sinon repli sur le premier article
 * encore présent dans products (anciennes commandes ou commandes sans shopId).
 */
export async function resolveOrderShops(
  orders: Pick<OrderLike, "id" | "shopId" | "items">[],
): Promise<Map<string, OrderShop>> {
  const out = new Map<string, OrderShop>();
  if (!orders.length) return out;

  const explicitIds = [...new Set(orders.map((o) => o.shopId).filter(isUuid))];
  const explicit = new Map<string, OrderShop>();
  if (explicitIds.length) {
    const rows = await db
      .select({ id: schema.shops.id, name: schema.shops.name, ownerId: schema.shops.ownerId })
      .from(schema.shops)
      .where(inArray(schema.shops.id, explicitIds));
    for (const r of rows) explicit.set(r.id, r);
  }

  const unresolved = orders.filter((o) => !(o.shopId && explicit.has(o.shopId)));
  const productIds = [
    ...new Set(
      unresolved.flatMap((o) => (Array.isArray(o.items) ? o.items : []).map((it) => it?.productId)).filter(isUuid),
    ),
  ];
  const viaProduct = new Map<string, OrderShop>();
  if (productIds.length) {
    const rows = await db
      .select({
        productId: schema.products.id,
        id: schema.shops.id,
        name: schema.shops.name,
        ownerId: schema.shops.ownerId,
      })
      .from(schema.products)
      .innerJoin(schema.shops, eq(schema.shops.id, schema.products.shopId))
      .where(inArray(schema.products.id, productIds));
    for (const r of rows) viaProduct.set(r.productId, { id: r.id, name: r.name, ownerId: r.ownerId });
  }

  for (const o of orders) {
    let shop = o.shopId ? explicit.get(o.shopId) : undefined;
    if (!shop) {
      for (const it of Array.isArray(o.items) ? o.items : []) {
        const found = viaProduct.get(it?.productId);
        if (found) {
          shop = found;
          break;
        }
      }
    }
    if (shop) out.set(o.id, shop);
  }
  return out;
}

export async function loadBuyers(userIds: string[]): Promise<Map<string, OrderBuyer>> {
  const ids = [...new Set(userIds.filter(isUuid))];
  const out = new Map<string, OrderBuyer>();
  if (!ids.length) return out;
  const rows = await db
    .select({ id: schema.users.id, name: schema.users.name, city: schema.users.city })
    .from(schema.users)
    .where(inArray(schema.users.id, ids));
  for (const r of rows) out.set(r.id, { name: r.name, city: r.city });
  return out;
}

export type EnrichedOrder<T extends OrderLike = OrderLike> = Omit<T, "shopId"> & {
  shopId: string | null;
  shopName: string | null;
  buyer?: OrderBuyer | null;
};

/** Ajoute shopId/shopName résolus (et éventuellement l'acheteur) aux commandes. */
export async function enrichOrders<T extends OrderLike>(
  orders: T[],
  opts: { withBuyer?: boolean } = {},
): Promise<EnrichedOrder<T>[]> {
  const shops = await resolveOrderShops(orders);
  const buyers = opts.withBuyer ? await loadBuyers(orders.map((o) => o.userId)) : null;
  return orders.map((o) => {
    const shop = shops.get(o.id) || null;
    const base = { ...o, shopId: shop?.id ?? o.shopId ?? null, shopName: shop?.name ?? null };
    if (opts.withBuyer) return { ...base, buyer: buyers?.get(o.userId) ?? null };
    return base;
  });
}

/** Notifie des utilisateurs distincts, sauf l'auteur de l'action. */
export async function notifyOrderUsers(userIds: Array<string | null | undefined>, body: string, actorId?: string) {
  const ids = [...new Set(userIds.filter((id): id is string => !!id && id !== actorId))];
  if (!ids.length) return;
  await db.insert(schema.notifications).values(ids.map((userId) => ({ userId, body })));
}
