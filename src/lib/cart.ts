import 'server-only';

import { and, asc, eq, sql } from 'drizzle-orm';

import { db, schema } from '@/lib/db';
import { OrderError } from '@/lib/orders/service';

const { cartItems, products } = schema;

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  price: number;
  stock: number;
  minOrder: number;
  imagePath: string | null;
  isActive: boolean;
  quantity: number;
  /** Why this line cannot be checked out as it is, if anything. */
  problem: string | null;
}

export async function getCart(userId: string): Promise<CartLine[]> {
  const rows = await db
    .select({
      productId: products.id,
      slug: products.slug,
      name: products.name,
      unit: products.unit,
      price: products.price,
      stock: products.stock,
      minOrder: products.minOrder,
      imagePath: products.imagePath,
      isActive: products.isActive,
      quantity: cartItems.quantity,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .where(eq(cartItems.userId, userId))
    .orderBy(asc(products.name));
  return rows.map((r) => ({
    ...r,
    problem: !r.isActive
      ? 'Produk ini sudah tidak dijual.'
      : r.stock === 0
        ? 'Stok habis.'
        : r.quantity > r.stock
          ? `Stok tinggal ${r.stock} ${r.unit}.`
          : r.quantity < r.minOrder
            ? `Minimal pembelian ${r.minOrder} ${r.unit}.`
            : null,
  }));
}

export async function cartCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(cartItems)
    .where(eq(cartItems.userId, userId));
  return row?.n ?? 0;
}

async function loadProduct(productId: string): Promise<typeof products.$inferSelect> {
  const [product] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (!product || !product.isActive) throw new OrderError('Produk tidak ditemukan atau sudah tidak dijual.');
  return product;
}

function checkQuantity(product: typeof products.$inferSelect, quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) throw new OrderError('Jumlah tidak valid.');
  if (quantity < product.minOrder) throw new OrderError(`Minimal pembelian ${product.minOrder} ${product.unit}.`);
  if (product.stock === 0) throw new OrderError(`${product.name} sedang habis.`);
  if (quantity > product.stock) throw new OrderError(`Stok ${product.name} tinggal ${product.stock} ${product.unit}.`);
}

/** Adds to whatever is already in the cart for this product. */
export async function addToCart(userId: string, productId: string, quantity: number): Promise<void> {
  const product = await loadProduct(productId);
  const [existing] = await db
    .select({ quantity: cartItems.quantity })
    .from(cartItems)
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
    .limit(1);
  const next = Math.max((existing?.quantity ?? 0) + quantity, product.minOrder);
  checkQuantity(product, next);
  await db
    .insert(cartItems)
    .values({ userId, productId, quantity: next })
    .onConflictDoUpdate({ target: [cartItems.userId, cartItems.productId], set: { quantity: next, updatedAt: new Date() } });
}

export async function setCartQuantity(userId: string, productId: string, quantity: number): Promise<void> {
  if (quantity <= 0) {
    await removeFromCart(userId, productId);
    return;
  }
  const product = await loadProduct(productId);
  checkQuantity(product, quantity);
  await db
    .update(cartItems)
    .set({ quantity, updatedAt: new Date() })
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
}

export async function removeFromCart(userId: string, productId: string): Promise<void> {
  await db.delete(cartItems).where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
}
