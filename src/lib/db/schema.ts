/**
 * Database schema (PostgreSQL). Single source of truth: `npm run db:generate`
 * turns changes here into SQL migrations under /drizzle.
 *
 * Money is stored as whole Rupiah in integer columns; quantities are whole
 * units of the product's own unit (kg, karung, ikat, ...).
 */
import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- Drizzle column builder types are inferred
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- Drizzle column builder types are inferred
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

// Durable product photos for serverless deployments with a read-only filesystem.
const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
export const productImages = pgTable('product_images', {
  name: text('name').primaryKey(),
  contentType: text('content_type').notNull(),
  data: bytea('data').notNull(),
  createdAt: createdAt(),
});

/* ── Enums ──────────────────────────────────────────────────────── */

export const userRole = pgEnum('user_role', ['admin', 'validator', 'operator', 'farmer', 'customer']);
export const userStatus = pgEnum('user_status', ['active', 'suspended']);
export const orderStatus = pgEnum('order_status', [
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'completed',
  'cancelled',
  'rejected',
  'expired',
]);
export const fulfillment = pgEnum('fulfillment', ['pickup', 'delivery']);
export const paymentStatus = pgEnum('payment_status', ['pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded']);
export const payoutStatus = pgEnum('payout_status', ['unpaid', 'paid']);

/* ── Accounts ───────────────────────────────────────────────────── */

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** E.164, e.g. +6281234567890. Used to sign in. */
    phone: text('phone').notNull(),
    email: text('email'),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull().default('customer'),
    status: userStatus('status').notNull().default('active'),
    address: text('address'),
    city: text('city'),
    postalCode: text('postal_code'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('users_phone_key').on(t.phone), uniqueIndex('users_email_key').on(t.email)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the session token; the raw token only ever lives in the cookie. */
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
);

/* ── Supply: farmers deposit produce with the cooperative ───────── */

export const farmers = pgTable(
  'farmers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    phone: text('phone'),
    village: text('village'),
    notes: text('notes'),
    /** Optional login so the farmer can follow their deposits and earnings. */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('farmers_user_key').on(t.userId)],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [uniqueIndex('categories_slug_key').on(t.slug)],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    description: text('description').notNull().default(''),
    unit: text('unit').notNull(),
    /** Selling price per unit, in Rupiah. */
    price: integer('price').notNull(),
    stock: integer('stock').notNull().default(0),
    minOrder: integer('min_order').notNull().default(1),
    imagePath: text('image_path'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('products_slug_key').on(t.slug),
    index('products_category_idx').on(t.categoryId),
    check('products_price_check', sql`${t.price} >= 0`),
    check('products_stock_check', sql`${t.stock} >= 0`),
    check('products_min_order_check', sql`${t.minOrder} >= 1`),
  ],
);

export const deposits = pgTable(
  'deposits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    farmerId: uuid('farmer_id')
      .notNull()
      .references(() => farmers.id, { onDelete: 'restrict' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    /** What the cooperative owes the farmer per unit, in Rupiah. */
    unitPrice: integer('unit_price').notNull(),
    total: integer('total').notNull(),
    payoutStatus: payoutStatus('payout_status').notNull().default('unpaid'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    paidBy: uuid('paid_by').references(() => users.id, { onDelete: 'set null' }),
    notes: text('notes'),
    receivedBy: uuid('received_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('deposits_farmer_idx').on(t.farmerId),
    index('deposits_product_idx').on(t.productId),
    check('deposits_quantity_check', sql`${t.quantity} > 0`),
    check('deposits_unit_price_check', sql`${t.unitPrice} >= 0`),
  ],
);

/* ── Shopping ───────────────────────────────────────────────────── */

export const cartItems = pgTable(
  'cart_items',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.productId] }), check('cart_items_quantity_check', sql`${t.quantity} > 0`)],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Human-readable reference shown to buyers, e.g. KOP-261120-7F3K. */
    code: text('code').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: orderStatus('status').notNull().default('pending_payment'),
    subtotal: integer('subtotal').notNull(),
    shippingFee: integer('shipping_fee').notNull().default(0),
    total: integer('total').notNull(),
    fulfillment: fulfillment('fulfillment').notNull(),
    recipientName: text('recipient_name').notNull(),
    recipientPhone: text('recipient_phone').notNull(),
    address: text('address'),
    notes: text('notes'),
    /** Stock is held until this moment; unpaid orders past it expire. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** True while the order's quantities are subtracted from product stock. */
    stockReserved: boolean('stock_reserved').notNull().default(true),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    validatedAt: timestamp('validated_at', { withTimezone: true }),
    validatedBy: uuid('validated_by').references(() => users.id, { onDelete: 'set null' }),
    rejectedReason: text('rejected_reason'),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    shippedBy: uuid('shipped_by').references(() => users.id, { onDelete: 'set null' }),
    courier: text('courier'),
    trackingNumber: text('tracking_number'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: uuid('completed_by').references(() => users.id, { onDelete: 'set null' }),
    /** Set when money was received for an order that can no longer be fulfilled. */
    needsRefund: boolean('needs_refund').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('orders_code_key').on(t.code),
    index('orders_user_idx').on(t.userId),
    index('orders_status_idx').on(t.status),
    check('orders_amounts_check', sql`${t.subtotal} >= 0 AND ${t.shippingFee} >= 0 AND ${t.total} = ${t.subtotal} + ${t.shippingFee}`),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    /** Snapshots: what the buyer saw and paid, independent of later product edits. */
    productName: text('product_name').notNull(),
    unit: text('unit').notNull(),
    unitPrice: integer('unit_price').notNull(),
    quantity: integer('quantity').notNull(),
    subtotal: integer('subtotal').notNull(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    check('order_items_quantity_check', sql`${t.quantity} > 0`),
    check('order_items_subtotal_check', sql`${t.subtotal} = ${t.unitPrice} * ${t.quantity}`),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    /** order_id sent to the payment provider (unique per attempt). */
    providerRef: text('provider_ref').notNull(),
    snapToken: text('snap_token'),
    redirectUrl: text('redirect_url'),
    status: paymentStatus('status').notNull().default('pending'),
    method: text('method'),
    amount: integer('amount').notNull(),
    raw: jsonb('raw'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('payments_provider_ref_key').on(t.providerRef), index('payments_order_idx').on(t.orderId)],
);

export const orderEvents = pgTable(
  'order_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [index('order_events_order_idx').on(t.orderId)],
);

/* ── Operations ─────────────────────────────────────────────────── */

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entity: text('entity'),
    entityId: text('entity_id'),
    details: jsonb('details'),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
);

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
