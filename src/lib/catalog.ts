import 'server-only';

import { and, asc, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import { db, schema } from '@/lib/db';

const { products, categories } = schema;

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  unit: string;
  price: number;
  stock: number;
  minOrder: number;
  imagePath: string | null;
  isActive: boolean;
  description: string;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
}

const productFields = {
  id: products.id,
  slug: products.slug,
  name: products.name,
  unit: products.unit,
  price: products.price,
  stock: products.stock,
  minOrder: products.minOrder,
  imagePath: products.imagePath,
  isActive: products.isActive,
  description: products.description,
  categoryId: products.categoryId,
  categoryName: categories.name,
  categorySlug: categories.slug,
};

export async function listCategories(): Promise<Array<{ id: string; name: string; slug: string; productCount: number }>> {
  return db
    .select({ id: categories.id, name: categories.name, slug: categories.slug, productCount: count(products.id) })
    .from(categories)
    .leftJoin(products, and(eq(products.categoryId, categories.id), eq(products.isActive, true)))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

/** Escapes LIKE wildcards so a search term is matched literally. */
const likeTerm = (q: string): string => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export async function listProducts(
  opts: { categorySlug?: string | undefined; q?: string | undefined; includeInactive?: boolean | undefined } = {},
): Promise<ProductCard[]> {
  const filters = [];
  if (!opts.includeInactive) filters.push(eq(products.isActive, true));
  if (opts.categorySlug) filters.push(eq(categories.slug, opts.categorySlug));
  const q = opts.q?.trim().slice(0, 60);
  if (q) filters.push(or(ilike(products.name, likeTerm(q)), ilike(products.description, likeTerm(q))));
  return db
    .select(productFields)
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(filters.length ? and(...filters) : undefined)
    // In-stock products first, then by name.
    .orderBy(desc(sql`${products.stock} > 0`), asc(products.name));
}

export async function getProductBySlug(slug: string, includeInactive = false): Promise<ProductCard | null> {
  const rows = await db
    .select(productFields)
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(includeInactive ? eq(products.slug, slug) : and(eq(products.slug, slug), eq(products.isActive, true)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getProductById(id: string): Promise<ProductCard | null> {
  const rows = await db.select(productFields).from(products).leftJoin(categories, eq(categories.id, products.categoryId)).where(eq(products.id, id)).limit(1);
  return rows[0] ?? null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}
