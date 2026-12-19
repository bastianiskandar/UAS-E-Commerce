// Demo data for the cooperative store (Indonesian). WIPES every table first.
//   npm run db:seed
// Dates are relative to now; randomness is seeded so every run looks the same.
import { hash } from '@node-rs/argon2';
import pg from 'pg';

import { loadEnv } from './db/common.mjs';

const env = loadEnv();
const url = env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Run `npm run db:init` first.');
  process.exit(1);
}
const host = new URL(url).hostname;
const deploySeed = process.argv.includes('--deploy');
if (!['127.0.0.1', 'localhost', '::1'].includes(host) && !deploySeed && !process.argv.includes('--allow-remote')) {
  console.error(`Refusing to wipe a non-local database (${host}). Pass --allow-remote if you really mean it.`);
  process.exit(1);
}

const PASSWORD = deploySeed ? env.SEED_PASSWORD : 'Koperasi#2026';
if (deploySeed && (env.SEED_DEMO_DATA !== '1' || !PASSWORD || PASSWORD.length < 12 || PASSWORD === 'Koperasi#2026')) {
  console.error('Seed deploy memerlukan SEED_DEMO_DATA=1 dan SEED_PASSWORD unik minimal 12 karakter.');
  process.exit(1);
}
const NOW = Date.now();
const DAY = 86_400_000;
const HOUR = 3_600_000;

let seed = 20261120;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const at = (ms) => new Date(Math.min(ms, NOW - 60_000)).toISOString();
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const STORE = {
  store_name: 'Koperasi Tani Makmur Sejahtera',
  store_tagline: 'Hasil panen petani anggota, langsung dari gudang koperasi.',
  store_address: 'Jl. Raya Koperasi No. 1, Kota Serang, Banten 42111',
  store_phone: '0812-0000-0000',
  delivery_fee: '15000',
  pickup_note: 'Ambil di gudang koperasi, Senin sampai Sabtu pukul 08.00 sampai 16.00 WIB.',
  order_prefix: 'KTM',
};

const USERS = [
  { key: 'admin', name: 'Budi Santoso', phone: '+6281200000001', role: 'admin' },
  { key: 'validator', name: 'Siti Rahmawati', phone: '+6281200000002', role: 'validator' },
  { key: 'operator', name: 'Agus Prasetyo', phone: '+6281200000003', role: 'operator' },
  { key: 'darmo', name: 'Darmo', phone: '+6281200000011', role: 'farmer' },
  { key: 'yati', name: 'Suyati', phone: '+6281200000012', role: 'farmer' },
  { key: 'rina', name: 'Rina Wulandari', phone: '+6281200000021', role: 'customer', address: 'Jl. Ki Mas Jong No. 14', city: 'Kota Serang', postal: '42116' },
  { key: 'dedi', name: 'Dedi Kurniawan', phone: '+6281200000022', role: 'customer', address: 'Perum Taman Banten Lestari Blok C2 No. 8', city: 'Kota Serang', postal: '42123' },
  { key: 'sri', name: 'Warung Bu Sri', phone: '+6281200000023', role: 'customer', address: 'Pasar Rau, Kios B-17', city: 'Kota Serang', postal: '42117' },
];

const FARMERS = [
  { name: 'Darmo', village: 'Desa Sukamaju, Kec. Ciruas', user: 'darmo' },
  { name: 'Suyati', village: 'Desa Cikande, Kec. Cikande', user: 'yati' },
  { name: 'Ujang Saepudin', village: 'Desa Kragilan, Kec. Kragilan' },
  { name: 'Asep Hidayat', village: 'Desa Baros, Kec. Baros' },
  { name: 'Iis Nurhayati', village: 'Desa Pabuaran, Kec. Pabuaran' },
  { name: 'Wawan Setiawan', village: 'Desa Petir, Kec. Petir' },
  { name: 'Endang Supriatna', village: 'Desa Padarincang, Kec. Padarincang' },
  { name: 'Lilis Suryani', village: 'Desa Cinangka, Kec. Cinangka' },
];

const CATEGORIES = ['Beras', 'Sayuran', 'Bumbu Dapur', 'Buah', 'Palawija', 'Olahan Petani'];

// [name, category, unit, price, farmer share of price, description]
const PRODUCTS = [
  ['Beras Pandan Wangi Premium', 'Beras', 'karung 5 kg', 78000, 0.8, 'Beras pulen beraroma pandan dari sawah anggota di Ciruas. Digiling ulang di koperasi dan dikemas dalam karung 5 kg.'],
  ['Beras Medium', 'Beras', 'kg', 13500, 0.82, 'Beras medium untuk kebutuhan harian, butir utuh dan bersih dari kotoran.'],
  ['Cabai Merah Keriting', 'Bumbu Dapur', 'kg', 42000, 0.75, 'Cabai merah keriting segar, dipetik maksimal dua hari sebelum dikirim.'],
  ['Cabai Rawit Hijau', 'Bumbu Dapur', 'kg', 38000, 0.75, 'Cabai rawit hijau pedas, cocok untuk sambal dan lalapan.'],
  ['Bawang Merah', 'Bumbu Dapur', 'kg', 36000, 0.78, 'Bawang merah kering angin, umbi padat dan tahan disimpan.'],
  ['Tomat Merah', 'Sayuran', 'kg', 12000, 0.72, 'Tomat merah matang pohon, cocok untuk sambal dan masakan.'],
  ['Kangkung', 'Sayuran', 'ikat', 3500, 0.7, 'Kangkung darat segar, satu ikat sekitar 250 gram.'],
  ['Bayam Hijau', 'Sayuran', 'ikat', 3500, 0.7, 'Bayam hijau segar, satu ikat sekitar 250 gram.'],
  ['Terong Ungu', 'Sayuran', 'kg', 9000, 0.72, 'Terong ungu panjang, kulit mengkilap dan daging padat.'],
  ['Jagung Manis', 'Palawija', 'kg', 8000, 0.75, 'Jagung manis kupas kulit luar, enak direbus atau dibakar.'],
  ['Kacang Tanah Kupas', 'Palawija', 'kg', 32000, 0.78, 'Kacang tanah kupas sortir, siap disangrai atau dijadikan bumbu pecel.'],
  ['Pisang Tanduk', 'Buah', 'sisir', 25000, 0.75, 'Pisang tanduk tua, cocok untuk digoreng atau dikukus.'],
  ['Rambutan Binjai', 'Buah', 'kg', 15000, 0.72, 'Rambutan binjai musim panen, daging tebal dan manis.'],
  ['Gula Aren Cetak', 'Olahan Petani', 'kg', 35000, 0.8, 'Gula aren murni dari penyadap di Padarincang, tanpa campuran gula pasir.'],
  ['Emping Melinjo', 'Olahan Petani', 'bungkus 250 g', 30000, 0.8, 'Emping melinjo khas Banten, ditumbuk tangan dan dijemur matahari.'],
  ['Madu Hutan', 'Olahan Petani', 'botol 500 ml', 85000, 0.82, 'Madu hutan murni dari lebah liar di kaki Gunung Karang.'],
  ['Kopi Robusta Bubuk', 'Olahan Petani', 'bungkus 250 g', 32000, 0.78, 'Kopi robusta dari kebun anggota, disangrai medium dan digiling halus.'],
];

const client = new pg.Client({ connectionString: url });
await client.connect();
const q = (text, values) => client.query(text, values);

try {
  await q('BEGIN');
  if (deploySeed) {
    // Never clear a deployed database. Lock the tables while checking and seeding.
    await q(`LOCK TABLE audit_logs, order_events, payments, order_items, orders, cart_items, deposits, products,
             categories, farmers, sessions, users, settings, product_images IN EXCLUSIVE MODE`);
    const { rows } = await q(`SELECT EXISTS (
      SELECT 1 FROM users UNION ALL SELECT 1 FROM products UNION ALL SELECT 1 FROM categories
      UNION ALL SELECT 1 FROM farmers UNION ALL SELECT 1 FROM settings UNION ALL SELECT 1 FROM orders
      UNION ALL SELECT 1 FROM deposits UNION ALL SELECT 1 FROM product_images
      UNION ALL SELECT 1 FROM audit_logs UNION ALL SELECT 1 FROM sessions
    ) AS occupied`);
    if (rows[0].occupied) throw new Error('Seed deploy dibatalkan karena database sudah berisi data. Tidak ada data yang dihapus.');
  } else {
    if (process.env.VERCEL === '1') throw new Error('Seed destruktif tidak boleh dijalankan di Vercel.');
    await q(`TRUNCATE audit_logs, order_events, payments, order_items, orders, cart_items, deposits, products,
             categories, farmers, sessions, users, settings RESTART IDENTITY CASCADE`);
  }

  for (const [key, value] of Object.entries(STORE)) {
    await q('INSERT INTO settings (key, value) VALUES ($1, $2)', [key, value]);
  }

  console.log('Creating accounts…');
  const userId = {};
  for (const u of USERS) {
    const passwordHash = await hash(PASSWORD);
    const { rows } = await q(
      `INSERT INTO users (name, phone, password_hash, role, address, city, postal_code, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [u.name, u.phone, passwordHash, u.role, u.address ?? null, u.city ?? null, u.postal ?? null, at(NOW - int(60, 200) * DAY)],
    );
    userId[u.key] = rows[0].id;
  }

  const farmerIds = [];
  for (const f of FARMERS) {
    const linked = f.user ? USERS.find((u) => u.key === f.user) : null;
    const { rows } = await q(
      'INSERT INTO farmers (name, phone, village, user_id, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [f.name, linked?.phone ?? null, f.village, f.user ? userId[f.user] : null, at(NOW - int(90, 300) * DAY)],
    );
    farmerIds.push(rows[0].id);
  }

  const categoryId = {};
  for (const [i, name] of CATEGORIES.entries()) {
    const { rows } = await q('INSERT INTO categories (name, slug, sort_order) VALUES ($1, $2, $3) RETURNING id', [name, slugify(name), i]);
    categoryId[name] = rows[0].id;
  }

  console.log('Creating products and farmer deposits…');
  const products = [];
  for (const [name, category, unit, price, share, description] of PRODUCTS) {
    const { rows } = await q(
      `INSERT INTO products (slug, name, category_id, description, unit, price, stock, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, $7) RETURNING id`,
      [slugify(name), name, categoryId[category], description, unit, price, at(NOW - 45 * DAY)],
    );
    products.push({ id: rows[0].id, name, unit, price, stock: 0, buyPrice: Math.round((price * share) / 100) * 100 });
  }

  // Two to four deposits per product over the last six weeks.
  for (const p of products) {
    const deposits = int(2, 4);
    for (let i = 0; i < deposits; i++) {
      const daysAgo = int(1, 42);
      const qty = p.price >= 60000 ? int(8, 25) : p.unit === 'ikat' ? int(40, 120) : int(20, 90);
      const paid = daysAgo > 10;
      const created = NOW - daysAgo * DAY - int(1, 8) * HOUR;
      await q(
        `INSERT INTO deposits (farmer_id, product_id, quantity, unit_price, total, payout_status, paid_at, paid_by, received_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [pick(farmerIds), p.id, qty, p.buyPrice, qty * p.buyPrice, paid ? 'paid' : 'unpaid', paid ? at(created + 3 * DAY) : null,
         paid ? userId.admin : null, userId.operator, at(created)],
      );
      p.stock += qty;
    }
  }

  console.log('Creating orders…');
  const buyers = ['rina', 'dedi', 'sri', 'darmo'];
  const plan = [
    ...Array(9).fill('completed'),
    'shipped', 'shipped',
    'processing', 'processing',
    'paid', 'paid', 'paid',
    'pending_payment',
    'cancelled', 'expired', 'rejected',
  ];
  const methods = ['qris', 'bank_transfer', 'gopay', 'shopeepay', 'bank_transfer'];
  let seq = 0;
  const codeFor = (date) => {
    seq += 1;
    const d = new Date(date);
    const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const tail = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[int(0, 30)]).join('');
    return `${STORE.order_prefix}-${ymd}-${tail}`;
  };

  for (const [i, status] of plan.entries()) {
    const buyerKey = buyers[i % buyers.length];
    const buyer = USERS.find((u) => u.key === buyerKey);
    const ageDays = status === 'completed' ? int(6, 30) : status === 'pending_payment' ? 0 : int(1, 5);
    const created = status === 'pending_payment' ? NOW - 2 * HOUR : NOW - ageDays * DAY - int(1, 10) * HOUR;
    const lines = [];
    const chosen = new Set();
    for (let n = int(1, 4); n > 0; n--) {
      const p = pick(products);
      if (chosen.has(p.id) || p.stock < 5) continue;
      chosen.add(p.id);
      const qty = p.unit === 'ikat' ? int(2, 10) : int(1, 5);
      lines.push({ p, qty });
    }
    if (!lines.length) continue;

    const delivery = rand() < 0.6;
    const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
    const shippingFee = delivery ? Number(STORE.delivery_fee) : 0;
    const total = subtotal + shippingFee;
    const holdsStock = !['cancelled', 'expired'].includes(status);
    const code = codeFor(created);

    const paidAt = ['paid', 'processing', 'shipped', 'completed', 'rejected'].includes(status) ? created + int(5, 60) * 60_000 : null;
    const validatedAt = ['processing', 'shipped', 'completed'].includes(status) ? paidAt + int(1, 6) * HOUR : null;
    const shippedAt = ['shipped', 'completed'].includes(status) ? validatedAt + int(2, 20) * HOUR : null;
    const completedAt = status === 'completed' ? shippedAt + int(4, 30) * HOUR : null;

    const { rows } = await q(
      `INSERT INTO orders (code, user_id, status, subtotal, shipping_fee, total, fulfillment, recipient_name, recipient_phone,
         address, expires_at, stock_reserved, paid_at, validated_at, validated_by, rejected_reason, shipped_at, shipped_by,
         courier, tracking_number, completed_at, completed_by, needs_refund, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$24) RETURNING id`,
      [
        code, userId[buyerKey], status, subtotal, shippingFee, total, delivery ? 'delivery' : 'pickup', buyer.name, buyer.phone,
        delivery ? `${buyer.address ?? 'Jl. Contoh No. 1'}, ${buyer.city ?? 'Kota Serang'} ${buyer.postal ?? ''}`.trim() : null,
        new Date(created + 24 * HOUR).toISOString(),
        holdsStock && status !== 'rejected',
        paidAt ? at(paidAt) : null,
        validatedAt ? at(validatedAt) : status === 'rejected' ? at(paidAt + 2 * HOUR) : null,
        validatedAt || status === 'rejected' ? userId.validator : null,
        status === 'rejected' ? 'Stok cabai di gudang ternyata rusak terkena hujan. Dana akan dikembalikan.' : null,
        shippedAt ? at(shippedAt) : null,
        shippedAt ? userId.operator : null,
        shippedAt ? (delivery ? 'Kurir Koperasi' : null) : null,
        shippedAt && delivery ? `KTM${int(100000, 999999)}` : null,
        completedAt ? at(completedAt) : null,
        completedAt ? (rand() < 0.5 ? userId[buyerKey] : userId.validator) : null,
        status === 'rejected',
        at(created),
      ],
    );
    const orderId = rows[0].id;

    for (const { p, qty } of lines) {
      await q(
        `INSERT INTO order_items (order_id, product_id, product_name, unit, unit_price, quantity, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, p.id, p.name, p.unit, p.price, qty, p.price * qty],
      );
      if (holdsStock && status !== 'rejected') p.stock -= qty;
    }

    const events = [['created', created, userId[buyerKey], null]];
    if (paidAt) {
      const method = pick(methods);
      await q(
        `INSERT INTO payments (order_id, provider, provider_ref, status, method, amount, paid_at, created_at, updated_at)
         VALUES ($1, 'midtrans', $2, 'paid', $3, $4, $5, $6, $5)`,
        [orderId, `${code}-1`, method, total, at(paidAt), at(created + 60_000)],
      );
      events.push(['paid', paidAt, null, `Pembayaran diterima (${method.replace('_', ' ')})`]);
    }
    if (status === 'expired') {
      await q(
        `INSERT INTO payments (order_id, provider, provider_ref, status, amount, created_at, updated_at)
         VALUES ($1, 'midtrans', $2, 'expired', $3, $4, $5)`,
        [orderId, `${code}-1`, total, at(created + 60_000), at(created + 24 * HOUR)],
      );
      events.push(['expired', created + 24 * HOUR, null, 'Batas waktu pembayaran habis, stok dikembalikan']);
    }
    if (status === 'cancelled') events.push(['cancelled', created + 30 * 60_000, userId[buyerKey], 'Dibatalkan pembeli']);
    if (status === 'rejected') events.push(['rejected', paidAt + 2 * HOUR, userId.validator, 'Stok cabai di gudang ternyata rusak terkena hujan. Dana akan dikembalikan.']);
    if (validatedAt) events.push(['validated', validatedAt, userId.validator, null]);
    if (shippedAt) events.push(['shipped', shippedAt, userId.operator, delivery ? 'Dikirim dengan Kurir Koperasi' : 'Siap diambil di gudang']);
    if (completedAt) events.push(['completed', completedAt, null, 'Barang diterima pembeli']);
    for (const [action, when, actor, note] of events) {
      await q('INSERT INTO order_events (order_id, actor_id, action, note, created_at) VALUES ($1, $2, $3, $4, $5)', [
        orderId, actor, action, note, at(when),
      ]);
    }
  }

  // A couple of products run low so the dashboard has something to flag.
  for (const p of products) {
    await q('UPDATE products SET stock = $1 WHERE id = $2', [Math.max(0, p.stock), p.id]);
  }
  await q("UPDATE products SET stock = 3 WHERE slug = 'madu-hutan'");
  await q("UPDATE products SET stock = 0, is_active = true WHERE slug = 'rambutan-binjai'");

  await q('COMMIT');
} catch (err) {
  await q('ROLLBACK');
  throw err;
} finally {
  await client.end();
}

console.log(deploySeed ? '\nSeed demo deploy selesai.' : '\nDone. Demo accounts (password for all: ' + PASSWORD + ')');
for (const u of USERS) {
  const local = '0' + u.phone.slice(3);
  console.log(`  ${u.role.padEnd(9)} ${u.name.padEnd(18)} ${local.replace(/(\d{4})(\d{4})(\d+)/, '$1-$2-$3')}`);
}
