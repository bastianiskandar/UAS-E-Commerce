import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import type React from 'react';

import { Card, PageHeader } from '@/components/ui/display';
import { Alert } from '@/components/ui/form';
import { requireStaff } from '@/lib/auth/session';
import { lanAddresses, lanUrl } from '@/lib/lan';

export const metadata: Metadata = { title: 'Hubungkan HP' };
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const APK_PATH = join(process.cwd(), 'dist', 'Coopera.apk');

async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#14301a', light: '#ffffff' } });
}

export default async function ConnectPhonePage(): Promise<React.JSX.Element> {
  await requireStaff('/admin/hubungkan');
  const host = (await headers()).get('host') ?? 'localhost:3000';
  const [hostname, port = '80'] = host.split(':');
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  // When this page is already open over the Wi-Fi address, that address is the right one.
  const appUrl = isLocalhost ? lanUrl(port) : `http://${host}`;
  const alternatives = isLocalhost ? lanAddresses().map((ip) => `http://${ip}:${port}`).filter((u) => u !== appUrl) : [];
  const apkAvailable = existsSync(APK_PATH);
  const apkSizeMb = apkAvailable ? (statSync(APK_PATH).size / 1_048_576).toFixed(1) : null;
  const [appQr, apkQr] = await Promise.all([
    appUrl ? qrSvg(`${appUrl}/produk`) : Promise.resolve(null),
    apkAvailable && appUrl ? qrSvg(`${appUrl}/download/Coopera.apk`) : Promise.resolve(null),
  ]);

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title="Hubungkan HP"
        description={
          <>
            Toko berjalan di laptop ini. HP yang tersambung ke <strong>Wi-Fi yang sama</strong> bisa membukanya selama jendela Coopera di laptop tetap terbuka.
          </>
        }
      />
      {!appUrl ? (
        <Alert tone="warning">Laptop belum tersambung ke Wi-Fi atau LAN, jadi HP belum bisa membukanya. Sambungkan laptop ke Wi-Fi lalu muat ulang halaman ini.</Alert>
      ) : (
        <Card className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:p-6">
          {appQr && (
            <div
              className="h-44 w-44 flex-shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
              aria-label="QR code alamat toko"
              dangerouslySetInnerHTML={{ __html: appQr }}
            />
          )}
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-sm text-[var(--color-text-secondary)]">Alamat toko untuk HP</p>
            <p className="mt-1 break-all font-mono text-xl font-semibold sm:text-2xl">{appUrl}</p>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">Pindai QR dengan kamera HP, atau ketik alamatnya di browser. Alamat bisa berubah jika laptop pindah Wi-Fi.</p>
            {alternatives.length > 0 && (
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                Tidak terbuka? Coba: <span className="font-mono text-[var(--color-text-secondary)]">{alternatives.join(', ')}</span>
              </p>
            )}
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Android</h2>
          {apkAvailable && apkQr ? (
            <div className="mt-3 flex items-start gap-4">
              <div className="h-28 w-28 flex-shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white p-1.5 [&>svg]:h-full [&>svg]:w-full" aria-label="QR code unduh aplikasi" dangerouslySetInnerHTML={{ __html: apkQr }} />
              <ol className="list-decimal space-y-1.5 pl-4 text-sm text-[var(--color-text-secondary)]">
                <li>Pindai QR untuk mengunduh <strong>Coopera.apk</strong> ({apkSizeMb} MB).</li>
                <li>Buka file dan izinkan &ldquo;instal dari sumber ini&rdquo; bila diminta.</li>
                <li>Buka aplikasi Coopera. Laptop akan dicari otomatis.</li>
              </ol>
            </div>
          ) : (
            <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
              Buka alamat di atas di Chrome, lalu menu ⋮ → <strong>Tambahkan ke layar utama</strong>.
            </p>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">iPhone</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-sm text-[var(--color-text-secondary)]">
            <li>Pindai QR alamat toko dengan Kamera, buka di <strong>Safari</strong>.</li>
            <li>Ketuk tombol <strong>Bagikan</strong>.</li>
            <li>Pilih <strong>Tambah ke Layar Utama</strong>.</li>
          </ol>
        </Card>
      </div>

      <Card className="p-5 text-sm text-[var(--color-text-secondary)]">
        <p className="font-semibold text-[var(--color-text-primary)]">HP tidak bisa membuka alamatnya?</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Pastikan HP dan laptop di Wi-Fi yang sama, bukan data seluler.</li>
          <li>Di Windows, jenis jaringan Wi-Fi harus <strong>Private</strong> (Settings, Network &amp; internet, Wi-Fi, nama jaringan, Network profile type).</li>
          <li>Wi-Fi kampus atau kantor sering memblokir antarperangkat. Pakai hotspot HP atau router sendiri.</li>
        </ul>
      </Card>
    </div>
  );
}
