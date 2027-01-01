import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdmin, requireUser } from "@/lib/auth";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { enrichOrders, isUuid, notifyOrderUsers, resolveOrderShops } from "@/lib/orders";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const NEXT: Record<string, string[]> = {
  "En attente": ["Confirmée", "Annulée"],
  "Confirmée": ["Livrée", "Annulée"],
  "Livrée": [],
  "Annulée": [],
};

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!isUuid(id)) throw notFound("Commande introuvable");
    const rows = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
    if (!rows.length) throw notFound("Commande introuvable");
    const order = rows[0];
    const shop = (await resolveOrderShops([order])).get(order.id) ?? null;
    if (order.userId !== user.id && shop?.ownerId !== user.id && !isAdmin(user)) throw forbidden();
    const [item] = await enrichOrders([order]);
    return json({ item });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!isUuid(id)) throw notFound("Commande introuvable");

    const b = await readJson<{ status?: unknown }>(req);
    const next = typeof b.status === "string" ? b.status.trim() : "";

    const [pre] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
    if (!pre) throw notFound("Commande introuvable");
    const shop = (await resolveOrderShops([pre])).get(pre.id) ?? null;

    const item = await db.transaction(async (tx) => {
      const rows = await tx.select().from(schema.orders).where(eq(schema.orders.id, id)).for("update").limit(1);
      const order = rows[0];
      if (!order) throw notFound("Commande introuvable");

      const own = order.userId === user.id;
      const seller = !!shop && shop.ownerId === user.id;
      const admin = isAdmin(user);
      if (!own && !seller && !admin) throw forbidden();

      if (!NEXT[order.status]?.includes(next)) throw badRequest("Changement d'état impossible");
      // L'acheteur peut seulement annuler ; confirmer ou livrer est réservé au vendeur propriétaire ou à l'administration.
      if (!seller && !admin && next !== "Annulée") throw forbidden("Action réservée au vendeur ou à l'administration");

      if (next === "Annulée") {
        for (const it of order.items) {
          await tx
            .update(schema.products)
            .set({ stock: sql`${schema.products.stock} + ${it.qty}` })
            .where(eq(schema.products.id, it.productId));
        }
      }
      const [updated] = await tx.update(schema.orders).set({ status: next }).where(eq(schema.orders.id, id)).returning();
      return updated;
    });

    await notifyOrderUsers(
      [item.userId, shop?.ownerId],
      `Commande LGK-${id.slice(0, 8).toUpperCase()} ${next}`,
      user.id,
    );

    const [enriched] = await enrichOrders([item]);
    return json({ item: enriched });
  } catch (e) {
    return handleError(e);
  }
}
