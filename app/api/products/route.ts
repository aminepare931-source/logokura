import { and, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdmin, requireUser } from "@/lib/auth";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { normalizeMediaUrl } from "@/lib/storage";
import { handleError, json, readJson } from "@/lib/http";
import { isUuid } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const mine = url.searchParams.get("mine") === "1";
    const q = url.searchParams.get("q")?.trim();
    const category = url.searchParams.get("category")?.trim();
    const city = url.searchParams.get("city")?.trim();
    const shopId = url.searchParams.get("shopId")?.trim();
    const min = Number(url.searchParams.get("min") || 0);
    const max = Number(url.searchParams.get("max") || 0);
    const sort = url.searchParams.get("sort");
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 24), 1), 100);
    const page = Math.max(Number(url.searchParams.get("page") || 1), 1);

    const where: SQL[] = [];
    if (mine) {
      // Toutes les annonces du vendeur connecté (en ligne, en pause, etc.), toutes ses boutiques.
      const user = await requireUser();
      where.push(eq(schema.shops.ownerId, user.id));
    } else {
      where.push(eq(schema.products.status, "active"));
    }
    if (q) where.push(sql`(${schema.products.title} ILIKE ${"%" + q + "%"} OR ${schema.products.description} ILIKE ${"%" + q + "%"})`);
    if (category) where.push(eq(schema.products.category, category));
    if (city) where.push(eq(schema.products.city, city));
    if (shopId) {
      if (!isUuid(shopId)) return json({ items: [], total: 0, page, limit });
      where.push(eq(schema.products.shopId, shopId));
    }
    if (min > 0) where.push(gte(schema.products.price, Math.round(min)));
    if (max > 0) where.push(lte(schema.products.price, Math.round(max)));

    const orderBy =
      sort === "price_asc" ? sql`${schema.products.price} asc`
      : sort === "price_desc" ? sql`${schema.products.price} desc`
      : desc(schema.products.createdAt);

    const whereSql = and(...where);
    const [items, [{ count }]] = await Promise.all([
      db
        .select({
          id: schema.products.id,
          title: schema.products.title,
          description: schema.products.description,
          price: schema.products.price,
          category: schema.products.category,
          city: schema.products.city,
          stock: schema.products.stock,
          status: schema.products.status,
          imageKeys: schema.products.imageKeys,
          videoUrl: schema.products.videoUrl,
          videoPosterUrl: schema.products.videoPosterUrl,
          createdAt: schema.products.createdAt,
          shopId: schema.shops.id,
          shopName: schema.shops.name,
        })
        .from(schema.products)
        .innerJoin(schema.shops, eq(schema.shops.id, schema.products.shopId))
        .where(whereSql)
        .orderBy(orderBy)
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.products)
        .innerJoin(schema.shops, eq(schema.shops.id, schema.products.shopId))
        .where(whereSql),
    ]);

    return json({ items, total: count, page, limit });
  } catch (e) {
    return handleError(e);
  }
}

type CreateBody = {
  title?: unknown;
  description?: unknown;
  price?: unknown;
  category?: unknown;
  city?: unknown;
  stock?: unknown;
  imageKeys?: unknown;
  imageUrl?: unknown;
  videoUrl?: unknown;
  videoPosterUrl?: unknown;
  shopId?: unknown;
};

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const b = await readJson<CreateBody>(req);

    const title = typeof b.title === "string" ? b.title.trim() : "";
    const price = Number(b.price);
    if (title.length < 3) throw badRequest("Titre trop court");
    if (!Number.isFinite(price) || price <= 0 || price > 1_000_000_000) throw badRequest("Prix invalide");

    let shopId = typeof b.shopId === "string" ? b.shopId : "";
    if (!shopId) {
      const own = await db.select({ id: schema.shops.id }).from(schema.shops).where(eq(schema.shops.ownerId, user.id)).limit(1);
      if (!own.length) throw badRequest("Vous devez d'abord créer une boutique");
      shopId = own[0].id;
    } else {
      const rows = await db.select({ ownerId: schema.shops.ownerId }).from(schema.shops).where(eq(schema.shops.id, shopId)).limit(1);
      if (!rows.length) throw notFound("Boutique introuvable");
      if (rows[0].ownerId !== user.id && !isAdmin(user)) throw forbidden("Cette boutique ne vous appartient pas");
    }

    // Images : nouvelle forme imageKeys (liste d'URL) ; l'ancienne imageUrl reste acceptée.
    const rawImages = Array.isArray(b.imageKeys) ? b.imageKeys : typeof b.imageUrl === "string" && b.imageUrl ? [b.imageUrl] : [];
    if (rawImages.length > 8) throw badRequest("8 images maximum par annonce");
    const imageKeys: string[] = [];
    for (const raw of rawImages) {
      const url = normalizeMediaUrl(raw, 500);
      if (!url) throw badRequest("URL d'image invalide (utilisez /api/uploads)");
      imageKeys.push(url);
    }

    let videoUrl: string | null = null;
    let videoPosterUrl: string | null = null;
    if (typeof b.videoUrl === "string" && b.videoUrl) {
      if (!/^(\/api\/uploads\/|https:\/\/)/.test(b.videoUrl)) throw badRequest("URL vidéo invalide (utilisez /api/uploads)");
      videoUrl = normalizeMediaUrl(b.videoUrl, 500);
    }
    if (typeof b.videoPosterUrl === "string" && b.videoPosterUrl) {
      if (!/^(\/api\/uploads\/|https:\/\/)/.test(b.videoPosterUrl)) throw badRequest("URL vidéo de couverture invalide (utilisez /api/uploads)");
      videoPosterUrl = normalizeMediaUrl(b.videoPosterUrl, 500);
    }

    const [item] = await db
      .insert(schema.products)
      .values({
        shopId,
        title,
        description: typeof b.description === "string" ? b.description.slice(0, 4000) : "",
        price: Math.round(price),
        category: typeof b.category === "string" && b.category ? b.category.slice(0, 60) : "divers",
        city: typeof b.city === "string" && b.city ? b.city.slice(0, 60) : user.city,
        stock: Math.max(0, Math.min(9999, Math.round(Number(b.stock) || 1))),
        imageKeys,
        videoUrl,
        videoPosterUrl,
      })
      .returning();

    return json({ item }, 201);
  } catch (e) {
    return handleError(e);
  }
}
