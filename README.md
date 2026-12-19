# Coopera · Toko Koperasi Tani

Toko online koperasi: petani anggota menyetor hasil panen ke koperasi, koperasi menjualnya,
dan pembeli yang sudah mendaftar bisa memesan serta membayar secara online.

- **Next.js 15** (App Router, Server Actions) dengan **PostgreSQL 17** lokal (tanpa Supabase)
- **Drizzle ORM** untuk akses data, migrasi SQL di folder `drizzle/`
- Login sendiri: nomor HP + password (argon2), sesi cookie `httpOnly`
- Pembayaran **Midtrans Snap** (QRIS, VA bank, GoPay, ShopeePay, kartu)
- Pengiriman **RajaOngkir V2** (pencarian kecamatan/kota tujuan & kalkulasi tarif JNE, POS, TIKI, SiCepat, J&T)
- Halaman awal dan katalog memakai foto hasil tani. Sumber dan lisensi foto tercantum di [ASSET_CREDITS.md](ASSET_CREDITS.md).
- Semua tampilan berbahasa Indonesia, Rupiah, zona waktu WIB

## Alur

```
Petani setor ──► Stok bertambah ──► Pembeli pesan ──► Bayar (Midtrans)
                                                        │
       Selesai ◄── Pengiriman divalidasi ◄── Dikirim ◄── Validator memvalidasi
```

| Status pesanan | Artinya | Dilakukan oleh |
|---|---|---|
| Menunggu pembayaran | Stok ditahan 24 jam | Pembeli membayar atau membatalkan |
| Menunggu validasi | Sudah dibayar | Validator memeriksa, lalu memvalidasi atau menolak |
| Diproses | Lolos validasi | Petugas gudang mengemas dan mengirim |
| Dikirim / Siap diambil | Barang berangkat | Pembeli konfirmasi diterima, atau validator memvalidasi pengiriman |
| Selesai | Barang sudah diterima | |
| Ditolak | Validator menolak | Dana dikembalikan, lalu dicatat |
| Kedaluwarsa | Tidak dibayar 24 jam | Stok dikembalikan otomatis |

## Peran

| Peran | Bisa |
|---|---|
| Admin | Semua, termasuk pengguna, pengaturan, dan menandai pembayaran ke petani |
| Validator | Memvalidasi atau menolak pesanan, memvalidasi pengiriman, mencatat pengembalian dana |
| Petugas Gudang | Mencatat setoran petani, mengelola produk dan stok, mengirim pesanan |
| Petani | Melihat setoran dan pendapatannya sendiri, dan berbelanja |
| Pelanggan | Berbelanja dan memantau pesanannya |

## Menjalankan di laptop

Butuh Node.js 20 atau lebih baru dan Docker Desktop. Docker Compose menjalankan PostgreSQL 17
di `127.0.0.1:5433` dengan volume lokal `coopera_pgdata`.

```powershell
npm install
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
docker compose up -d --wait
npm run db:migrate
npm run db:seed    # hanya untuk database demo baru; menghapus data yang ada
npm run dev        # buka alamat yang ditampilkan Next.js
```

Untuk container `coopera-db` yang sudah dibuat sebelumnya, gunakan `docker start coopera-db`
dan lanjutkan `npm run dev`. Hentikan container tersebut sebelum memakai Compose pada port yang sama.
Setelah laptop dinyalakan ulang, pastikan Docker Desktop dan database berjalan sebelum `npm run dev`.

Alternatif tanpa Docker: letakkan binary PostgreSQL 17 di `tools/postgres/pgsql`, lalu jalankan
`npm run db:setup` untuk membuat cluster dan data demo baru.

| Perintah | Fungsi |
|---|---|
| `npm run db:init` | Membuat cluster PostgreSQL (127.0.0.1:5433), user dan database `coopera`, lalu menulis `DATABASE_URL` ke `.env.local` |
| `npm run db:start` / `db:stop` | Menyalakan / mematikan PostgreSQL dari binary lokal |
| `npm run db:generate` | Membuat file migrasi baru dari perubahan `src/lib/db/schema.ts` |
| `npm run db:migrate` | Menjalankan migrasi yang belum diterapkan |
| `npm run db:seed` | **Menghapus semua data** lalu mengisi data demo |
| `npm run typecheck` / `lint` | Pemeriksaan kode |

## Akun demo

Password semua akun: **`Koperasi#2026`**

| Peran | Nama | Nomor HP |
|---|---|---|
| Admin | Budi Santoso | 0812-0000-0001 |
| Validator | Siti Rahmawati | 0812-0000-0002 |
| Petugas Gudang | Agus Prasetyo | 0812-0000-0003 |
| Petani | Darmo | 0812-0000-0011 |
| Petani | Suyati | 0812-0000-0012 |
| Pelanggan | Rina Wulandari | 0812-0000-0021 |
| Pelanggan | Dedi Kurniawan | 0812-0000-0022 |
| Pelanggan | Warung Bu Sri | 0812-0000-0023 |

## Pembayaran Midtrans

Isi di `.env.local`:

```
MIDTRANS_SERVER_KEY=...      # dari dashboard.sandbox.midtrans.com > Settings > Access Keys
MIDTRANS_CLIENT_KEY=...
MIDTRANS_SIGNATURE_SECRET_KEY=... # Signature Secret Key dari dashboard Midtrans
MIDTRANS_IS_PRODUCTION=0     # 1 setelah akun produksi Midtrans aktif
```

- Tanpa kunci Midtrans dan dengan `PAYMENT_SIMULATION=1`, tombol bayar menandai pesanan lunas tanpa uang masuk.
  Mode ini otomatis mati begitu kunci Midtrans diisi. Jangan dipakai untuk toko sungguhan.
- Pembeli dapat memilih QRIS, transfer bank, e-wallet, atau semua metode sebelum membuka Snap.
  Metode harus aktif di akun Midtrans. Untuk QRIS umum, aktifkan GoPay QRIS atau ShopeePay QRIS.
  Setelah token dibuat, pilihan transaksi tersebut terkunci. Gunakan tombol bayar untuk membuka kembali transaksi.
- Di laptop, status pembayaran dicek ke Midtrans saat pembeli kembali ke halaman pesanan
  (tombol "Saya sudah bayar" dan "Cek status pembayaran" untuk petugas).
- Jika toko dipasang online, isi Payment Notification URL di dashboard Midtrans:
  `https://domain-anda/api/payments/midtrans`. Notifikasi diverifikasi dengan signature SHA-512
  dan jumlah bayar dicocokkan sebelum pesanan ditandai lunas.
- Akun Midtrans lama dapat memakai Server Key untuk verifikasi notifikasi bila Signature Secret Key belum tersedia.
  Untuk akun baru, isi `MIDTRANS_SIGNATURE_SECRET_KEY` sesuai dashboard.

## Pengiriman RajaOngkir

Isi di `.env.local`:

```
RAJAONGKIR_API_KEY=...       # API key RajaOngkir V2 (rajaongkir.komerce.id)
RAJAONGKIR_ORIGIN_ID=18637   # Contoh wilayah gudang demo, Cimuncang, Serang
RAJAONGKIR_ORIGIN_LABEL=Cimuncang, Serang, Banten 42111 (Gudang Koperasi)
RAJAONGKIR_COURIERS=jne:pos:tiki:jnt:sicepat
```

- Tanpa `RAJAONGKIR_API_KEY`, sistem memakai `RAJAONGKIR_SIMULATION=1` untuk simulasi tarif kurir domestik agar alur checkout tetap dapat diuji di lokal. Mode simulasi otomatis nonaktif saat kunci RajaOngkir diisi.
- Sesuaikan ID asal dengan kelurahan gudang sebenarnya sebelum memakai tarif untuk pengiriman nyata. Pelacakan membutuhkan nomor resi yang valid.

## Demo online dan laporan

- Website demo tersedia di [Coopera](https://coopera-smoky.vercel.app).
- Pembayaran menggunakan Midtrans Sandbox. Notifikasi pembayaran diarahkan ke `/api/payments/midtrans`.
- Laporan presentasi dan tangkapan layar tersedia di folder `Laporan`.

## Deploy ke Vercel dengan Neon

Coopera memakai PostgreSQL dan Drizzle. Neon menyediakan PostgreSQL terkelola tanpa Supabase.
Database Docker lokal tetap dapat dipakai untuk pengembangan.

1. Buat proyek Vercel dari repository ini. Di Marketplace pilih Neon, buat database baru
   di Singapore bila tersedia, lalu hubungkan ke proyek. Gunakan connection string PostgreSQL
   yang memiliki kredensial dan TLS (`sslmode=require`) sebagai `DATABASE_URL`.
   Untuk koneksi tanpa password dari integrasi native, ikuti petunjuk integrasi Neon untuk
   token dinamis atau gunakan connection string berpassword dari dashboard Neon.
2. Di Settings → Environment Variables, isi `DATABASE_URL`, `COOKIE_SECURE=1`,
   `CRON_SECRET` dengan nilai acak panjang, serta `MIDTRANS_SERVER_KEY`,
   `MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_SIGNATURE_SECRET_KEY` dari dashboard Midtrans.
   Untuk sandbox gunakan `MIDTRANS_IS_PRODUCTION=0`. Jangan simpan kunci di Git.
3. Untuk layanan sungguhan, set `PAYMENT_SIMULATION=0` dan `RAJAONGKIR_SIMULATION=0`.
   Isi `RAJAONGKIR_API_KEY` dan pengaturan asal/kurir jika memakai ongkir langsung.
   Jika layanan pengiriman belum tersedia, simulasi ongkir hanya untuk demo.
4. Setelah proyek Vercel terhubung lewat CLI, jalankan migrasi pada lingkungan tujuan:

   ```powershell
   vercel env run -e production -- npm run db:migrate
   ```

   Perintah menerapkan migrasi yang belum tercatat. Jangan arahkan ke database lokal
   bila tujuannya database Neon. Untuk proyek baru yang khusus demo, set
   `SEED_DEMO_DATA=1` dan `SEED_PASSWORD` unik minimal 12 karakter di Vercel, lalu jalankan
   `vercel env run -e production -- npm run db:seed:demo`. Perintah ini menolak database
   yang sudah berisi data. Setelah selesai, hapus variabel seed atau set ke 0.
   Akun demo memiliki nomor HP yang tercantum di atas. Gunakan password unik dan
   jangan aktifkan akun demo pada toko publik sungguhan.
5. Deploy proyek dan atur Payment Notification URL di Midtrans ke
   `https://domain-anda.vercel.app/api/payments/midtrans`. Perubahan variabel Vercel
   berlaku pada deployment baru. Uji transaksi di sandbox sebelum memakai kunci produksi.

Foto produk baru pada Vercel disimpan di PostgreSQL agar bertahan antar permintaan.
Foto unggahan lama di folder lokal perlu dipindahkan terpisah bila dipakai di Neon.
Jadwal harian `vercel.json` memanggil pembersihan pesanan kedaluwarsa dengan
`CRON_SECRET`. Halaman pesanan juga memeriksa kedaluwarsa saat dibuka.

## Keamanan

- Harga, ongkir, dan total selalu dihitung di server; stok dikurangi atomik saat checkout
- Setiap aksi memeriksa sesi dan izin peran di server; halaman admin mengembalikan 404 untuk non-petugas
- Validator tidak bisa memvalidasi pesanannya sendiri
- Password argon2, batas percobaan login, sesi dicabut saat password diganti atau akun dinonaktifkan
- Proteksi CSRF bawaan Server Actions, header keamanan (X-Frame-Options, nosniff, Referrer-Policy)
- Foto produk divalidasi dari isi file (JPG/PNG/WEBP, maks. 3 MB), nama acak
- PostgreSQL hanya mendengarkan di 127.0.0.1; kunci rahasia hanya di server
- Log audit untuk tindakan penting (login, validasi, penolakan, setoran, pembayaran ke petani, perubahan pengguna)
