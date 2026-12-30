import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { peerLabel } from "@/lib/chat";
import { handleError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Liste des conversations de l'utilisateur connecté : dernier message + non-lus.
export async function GET() {
  try {
    const user = await requireUser();
    const mine = or(eq(schema.messages.fromUserId, user.id), eq(schema.messages.toUserId, user.id));

    const rows = await db
      .select()
      .from(schema.messages)
      .where(mine)
      .orderBy(desc(schema.messages.createdAt))
      .limit(500);

    type Conv = { last: (typeof rows)[number]; unread: number };
    const conv = new Map<string, Conv>();
    for (const m of rows) {
      const peerId = m.fromUserId === user.id ? m.toUserId : m.fromUserId;
      let c = conv.get(peerId);
      if (!c) {
        c = { last: m, unread: 0 };
        conv.set(peerId, c);
      }
      if (m.toUserId === user.id && !m.readAt) c.unread++;
    }

    if (!conv.size) return json({ items: [] });

    const peers = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        shopName: schema.users.shopName,
        role: schema.users.role,
        avatarUrl: schema.users.avatarUrl,
      })
      .from(schema.users)
      .where(inArray(schema.users.id, [...conv.keys()]));

    const items = peers
      .map((other) => {
        const c = conv.get(other.id)!;
        return {
          other: { ...other, label: peerLabel(other) },
          last: {
            id: c.last.id,
            body: c.last.body,
            createdAt: c.last.createdAt,
            fromMe: c.last.fromUserId === user.id,
            readAt: c.last.readAt,
          },
          unread: c.unread,
        };
      })
      .sort((a, b) => new Date(b.last.createdAt).getTime() - new Date(a.last.createdAt).getTime());

    return json({ items });
  } catch (e) {
    return handleError(e);
  }
}

// Nombre total de messages non lus (pour la pastille de navigation).
export async function HEAD() {
  try {
    const user = await requireUser();
    const rows = await db
      .select({ id: schema.messages.id })
      .from(schema.messages)
      .where(and(eq(schema.messages.toUserId, user.id), isNull(schema.messages.readAt)))
      .limit(200);
    return new Response(null, { status: 200, headers: { "x-unread": String(rows.length) } });
  } catch (e) {
    return handleError(e);
  }
}
