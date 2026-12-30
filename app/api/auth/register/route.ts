import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession, currentUser, hashPassword } from "@/lib/auth";
import { badRequest, conflict } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Body = { name?: unknown; email?: unknown; password?: unknown; role?: unknown; shopName?: unknown; city?: unknown };

const ROLES = ["Acheteur", "Vendeur"];

export async function POST(req: Request) {
  try {
    const b = await readJson<Body>(req);
    const name = typeof b.name === "string" ? b.name.trim() : "";
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    const password = typeof b.password === "string" ? b.password : "";
    const role = typeof b.role === "string" && ROLES.includes(b.role) ? b.role : "Acheteur";
    const shopName = typeof b.shopName === "string" ? b.shopName.trim().slice(0, 80) : "";
    const city = typeof b.city === "string" ? b.city.trim().slice(0, 60) : "Ouagadougou";

    if (name.length < 2) throw badRequest("Indiquez votre nom");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw badRequest("Adresse e-mail invalide");
    if (password.length < 8) throw badRequest("Le mot de passe doit contenir au moins 8 caractères");

    const existing = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
    if (existing.length) throw conflict("Un compte existe déjà avec cet e-mail");

    const shop = role === "Vendeur" ? shopName || name : "";
    if (shop) {
      const [taken] = await db.select({ ownerId: schema.shops.ownerId }).from(schema.shops).where(eq(schema.shops.name, shop)).limit(1);
      if (taken && taken.ownerId) throw conflict("Ce nom de boutique est déjà utilisé. Choisissez-en un autre.");
    }

    const [user] = await db
      .insert(schema.users)
      .values({ email, name, passwordHash: await hashPassword(password), role, shopName: shop || null, city })
      .returning({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role, shopName: schema.users.shopName, city: schema.users.city });

    if (shop) {
      const [shopRow] = await db.select({ id: schema.shops.id, ownerId: schema.shops.ownerId }).from(schema.shops).where(eq(schema.shops.name, shop)).limit(1);
      if (shopRow) {
        if (!shopRow.ownerId) await db.update(schema.shops).set({ ownerId: user.id }).where(eq(schema.shops.id, shopRow.id));
      } else {
        await db.insert(schema.shops).values({ name: shop, ownerId: user.id, city });
      }
    }

    await createSession(user.id);
    return json({ user }, 201);
  } catch (e) {
    return handleError(e);
  }
}

export async function GET() {
  try {
    return json({ user: await currentUser() });
  } catch (e) {
    return handleError(e);
  }
}
