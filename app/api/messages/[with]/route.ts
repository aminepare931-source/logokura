import { and, asc, desc, eq, gt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { resolvePeer } from "@/lib/chat";
import { badRequest } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ with: string }> };

/**
 * GET /api/messages/<id|email|nom de boutique>?after=<date ISO>
 * Renvoie l'historique (ou seulement les nouveaux messages si `after` est fourni)
 * et marque comme lus les messages reçus.
 */
export async function GET(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { with: withParam } = await ctx.params;
    const other = await resolvePeer(withParam);
    if (other.id === user.id) throw badRequest("Impossible de s'écrire à soi-même");

    const afterRaw = new URL(req.url).searchParams.get("after") || "";
    const after = afterRaw ? new Date(afterRaw) : null;
    const validAfter = after && !Number.isNaN(after.getTime()) ? after : null;

    const pair = or(
      and(eq(schema.messages.fromUserId, user.id), eq(schema.messages.toUserId, other.id)),
      and(eq(schema.messages.fromUserId, other.id), eq(schema.messages.toUserId, user.id)),
    );
    const where = validAfter ? and(pair, gt(schema.messages.createdAt, validAfter)) : pair;

    // Sans curseur : les 200 derniers messages (les plus récents), remis dans l'ordre chronologique.
    // Avec curseur : les 200 messages postérieurs à `after`, dans l'ordre chronologique.
    const rows = validAfter
      ? await db.select().from(schema.messages).where(where).orderBy(asc(schema.messages.createdAt)).limit(200)
      : (await db.select().from(schema.messages).where(where).orderBy(desc(schema.messages.createdAt)).limit(200)).reverse();
    const items = rows;

    // Les messages reçus deviennent « lus » (sauf en mode lecture seule `peek=1`).
    const peek = new URL(req.url).searchParams.get("peek") === "1";
    if (!peek) {
      await db
        .update(schema.messages)
        .set({ readAt: new Date() })
        .where(and(eq(schema.messages.fromUserId, other.id), eq(schema.messages.toUserId, user.id), sql`${schema.messages.readAt} is null`));
    }

    return json({ other, items });
  } catch (e) {
    return handleError(e);
  }
}

/** POST /api/messages/<id|email|nom de boutique>  { body } */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { with: withParam } = await ctx.params;
    const other = await resolvePeer(withParam);
    if (other.id === user.id) throw badRequest("Impossible de s'écrire à soi-même");

    const b = await readJson<{ body?: unknown }>(req);
    const body = typeof b.body === "string" ? b.body.trim() : "";
    if (!body) throw badRequest("Message vide");
    if (body.length > 4000) throw badRequest("Message trop long (4000 caractères maximum)");

    // Date fixée côté application (précision milliseconde) : le curseur `after`
    // renvoyé au client correspond alors exactement à la valeur stockée.
    const [item] = await db.insert(schema.messages).values({ fromUserId: user.id, toUserId: other.id, body, createdAt: new Date() }).returning();
    await db.insert(schema.notifications).values({ userId: other.id, body: `Nouveau message de ${user.name}` });
    return json({ item, other }, 201);
  } catch (e) {
    return handleError(e);
  }
}
