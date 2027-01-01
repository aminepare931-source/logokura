import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdmin, requireUser } from "@/lib/auth";
import { badRequest, notFound } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { enrichOrders, isUuid, normalizeProvider, sanitizeDelivery } from "@/lib/orders";
import type { OrderItem, OrderPayment } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const all = url.searchParams.get("all") === "1" && isAdmin(user);
    const received = !all && url.searchParams.get("received") === "1";

    if (all) {
      // Administration : toutes les commandes, avec l'acheteur et la boutique.
      const items = await db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)).limit(100);
      return json({ items: await enrichOrders(items, { withBuyer: true }) });
    }

    if (received) {
      // Vendeur : commandes de ses boutiques (shopId explicite ou repli sur les produits).
      const shops = await db
        .select({ id: schema.shops.id })
        .from(schema.shops)
        .where(eq(schema.shops.ownerId, user.id));
      const shopIds = shops.map((s) => s.id);
      if (!shopIds.length) return json({ items: [] });

      const shopList = sql.join(shopIds.map((id) => sql`${id}::uuid`), sql`, `);
      const viaProducts = sql`exists (
        select 1
        from jsonb_array_elements(${schema.orders.items}) as e
        join ${schema.products} as p on p.id::text = (e->>'productId')
        where p.shop_id in (${shopList})
      )`;
      const items = await db
        .select()
        .from(schema.orders)
        .where(or(inArray(schema.orders.shopId, shopIds), and(isNull(schema.orders.shopId), viaProducts)))
        .orderBy(desc(schema.orders.createdAt))
        .limit(100);
      return json({ items: await enrichOrders(items, { withBuyer: true }) });
    }

    const items = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.userId, user.id))
      .orderBy(desc(schema.orders.createdAt))
      .limit(100);
    return json({ items: await enrichOrders(items) });
  } catch (e) {
    return handleError(e);
  }
}

type CreateBody = {
  items?: unknown;
  provider?: unknown;
  paymentMethod?: unknown;
  delivery?: unknown;
};

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const b = await readJson<CreateBody>(req);
    if (!Array.isArray(b.items) || b.items.length === 0) throw badRequest("Panier vide");
    if (b.items.length > 50) throw badRequest("Trop d'articles dans une commande");

    const wanted = new Map<string, number>();
    for (const raw of b.items) {
      const it = raw as { productId?: unknown; qty?: unknown };
      const id = typeof it.productId === "string" ? it.productId.trim() : "";
      if (!isUuid(id)) throw badRequest("Article invalide");
      const qty = Math.max(1, Math.min(99, Math.round(Number(it.qty) || 0)));
      wanted.set(id, (wanted.get(id) || 0) + qty);
    }

    const provider = normalizeProvider(b.provider ?? b.paymentMethod);
    const delivery = sanitizeDelivery(b.delivery);

    const order = await db.transaction(async (tx) => {
      // Verrouillage des lignes produit : deux commandes simultanées ne peuvent pas survendre le stock.
      const rows = await tx
        .select({
          id: schema.products.id,
          shopId: schema.products.shopId,
          title: schema.products.title,
          price: schema.products.price,
          status: schema.products.status,
          stock: schema.products.stock,
        })
        .from(schema.products)
        .where(inArray(schema.products.id, [...wanted.keys()] as [string, ...string[]]))
        .for("update");

      if (rows.length !== wanted.size) throw notFound("Un produit du panier n'existe plus");

      // Une commande = une boutique (le client groupe son panier par boutique).
      const shopIds = new Set(rows.map((r) => r.shopId));
      if (shopIds.size > 1) throw badRequest("Une commande ne peut contenir que des articles d'une même boutique");
      const shopId = rows[0].shopId;

      const items: OrderItem[] = [];
      for (const p of rows) {
        const qty = wanted.get(p.id)!;
        if (p.status !== "active") throw badRequest(`« ${p.title} » n'est plus en vente`);
        if (qty > p.stock) throw badRequest(`Stock insuffisant pour « ${p.title} » (${p.stock} restant)`);
        items.push({ productId: p.id, title: p.title, price: p.price, qty });
      }

      for (const it of items) {
        await tx
          .update(schema.products)
          .set({ stock: sql`${schema.products.stock} - ${it.qty}` })
          .where(eq(schema.products.id, it.productId));
      }

      const total = items.reduce((s, it) => s + it.price * it.qty, 0);
      const payment: OrderPayment = { provider, status: "pending", ...(delivery ? { delivery } : {}) };
      const [created] = await tx
        .insert(schema.orders)
        .values({ userId: user.id, shopId, total, items, status: "En attente", payment })
        .returning();
      return created;
    });

    const [shop] = await db
      .select({ id: schema.shops.id, name: schema.shops.name, ownerId: schema.shops.ownerId })
      .from(schema.shops)
      .where(eq(schema.shops.id, order.shopId!))
      .limit(1);

    const count = order.items.length;
    const plural = count > 1 ? "s" : "";
    const notifs = [
      { userId: user.id, body: `Commande enregistrée (${count} article${plural}, ${order.total} F CFA)` },
    ];
    if (shop?.ownerId && shop.ownerId !== user.id) {
      notifs.push({
        userId: shop.ownerId,
        body: `Nouvelle commande de ${user.name} : ${count} article${plural} (${order.total} F CFA)`,
      });
    }
    await db.insert(schema.notifications).values(notifs);

    const [item] = await enrichOrders([order]);
    return json({ item, shop: shop ? { id: shop.id, name: shop.name } : null }, 201);
  } catch (e) {
    return handleError(e);
  }
}
