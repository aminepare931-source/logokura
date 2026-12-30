import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { notFound } from "./errors";

// Identifiant public d'un interlocuteur (jamais d'e-mail ni de mot de passe).
export type ChatPeer = {
  id: string;
  name: string;
  shopName: string | null;
  role: string;
  avatarUrl: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PEER_COLS = {
  id: schema.users.id,
  name: schema.users.name,
  shopName: schema.users.shopName,
  role: schema.users.role,
  avatarUrl: schema.users.avatarUrl,
};

/**
 * Retrouve l'interlocuteur d'une conversation. Le paramètre peut être :
 * - son identifiant (uuid),
 * - son adresse e-mail (pratique pour retrouver un contact),
 * - le nom de sa boutique (c'est ce que le catalogue envoie quand on touche « Discuter »).
 */
export async function resolvePeer(withParam: string): Promise<ChatPeer> {
  const raw = decodeURIComponent(withParam || "").trim();
  if (!raw) throw notFound("Destinataire introuvable");

  if (UUID_RE.test(raw)) {
    const [u] = await db.select(PEER_COLS).from(schema.users).where(eq(schema.users.id, raw)).limit(1);
    if (u) return u;
  }

  if (raw.includes("@")) {
    const [u] = await db.select(PEER_COLS).from(schema.users).where(eq(schema.users.email, raw.toLowerCase())).limit(1);
    if (u) return u;
  }

  // Nom de boutique : le propriétaire est l'interlocuteur.
  const [shop] = await db
    .select({ ownerId: schema.shops.ownerId })
    .from(schema.shops)
    .where(eq(schema.shops.name, raw))
    .limit(1);
  if (shop?.ownerId) {
    const [u] = await db.select(PEER_COLS).from(schema.users).where(eq(schema.users.id, shop.ownerId)).limit(1);
    if (u) return u;
  }
  if (shop && !shop.ownerId) throw notFound("Cette boutique n'a pas encore de compte en ligne");

  // Dernier recours : un utilisateur qui porte exactement ce nom.
  const [u] = await db.select(PEER_COLS).from(schema.users).where(eq(schema.users.name, raw)).limit(1);
  if (u) return u;

  throw notFound("Ce vendeur n'est pas encore joignable sur Lôgôkura");
}

/** Nom affiché d'une conversation côté client (nom de boutique pour un vendeur, sinon nom). */
export function peerLabel(peer: ChatPeer): string {
  return (peer.shopName && peer.shopName.trim()) || peer.name;
}
