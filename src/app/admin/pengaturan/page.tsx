import type { Metadata } from 'next';
import type React from 'react';

import { SettingsForm } from '@/components/admin/settings-form';
import { Badge, Card, PageHeader } from '@/components/ui/display';
import { requireStaff } from '@/lib/auth/session';
import { midtransConfig } from '@/lib/payments/midtrans';
import { paymentMode } from '@/lib/payments/service';
import { getSettings } from '@/lib/settings';
import { rajaOngkirConfig, shippingMode, shippingOriginLabel } from '@/lib/shipping/rajaongkir';

export const metadata: Metadata = { title: 'Pengaturan' };

export default async function SettingsPage(): Promise<React.JSX.Element> {
  await requireStaff('/admin/pengaturan', 'settings:manage');
  const settings = await getSettings();
  const mode = paymentMode();
  const config = midtransConfig();
  const shipMode = shippingMode();
  const rajaConfig = rajaOngkirConfig();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Pengaturan" description="Identitas toko, ongkos kirim RajaOngkir, dan status pembayaran Midtrans." />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="p-5 sm:p-6">
          <SettingsForm settings={settings} />
        </Card>
        <div className="space-y-4">
          <Card className="h-fit space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Pembayaran online (Midtrans)</h2>
            <div className="flex items-center gap-2">
              <span className="text-[var(--color-text-secondary)]">Status:</span>
              {mode === 'midtrans' ? (
                <Badge tone="green">Midtrans {config?.isProduction ? 'produksi' : 'sandbox'}</Badge>
              ) : mode === 'simulation' ? (
                <Badge tone="amber">Simulasi</Badge>
              ) : (
                <Badge tone="red">Belum aktif</Badge>
              )}
            </div>
            <p className="text-[var(--color-text-secondary)]">
              Kunci Midtrans disimpan di file konfigurasi server (<span className="font-mono text-xs">MIDTRANS_SERVER_KEY</span> dan{' '}
              <span className="font-mono text-xs">MIDTRANS_CLIENT_KEY</span>), tidak di database, sehingga tidak bisa dibaca dari halaman ini.
            </p>
            {mode === 'midtrans' && !config?.isProduction && (
              <p className="text-[var(--color-text-secondary)]">
                Mode sandbox memakai uang simulasi dari Midtrans. Untuk menerima uang sungguhan, aktifkan akun produksi Midtrans lalu set{' '}
                <span className="font-mono text-xs">MIDTRANS_IS_PRODUCTION=1</span>.
              </p>
            )}
            <p className="text-[var(--color-text-secondary)]">
              Jika toko dipasang online, isi Payment Notification URL di dashboard Midtrans dengan{' '}
              <span className="break-all font-mono text-xs">https://domain-anda/api/payments/midtrans</span>. Di laptop, status pembayaran dicek otomatis saat pembeli kembali ke halaman pesanan.
            </p>
          </Card>

          <Card className="h-fit space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Pengiriman (RajaOngkir)</h2>
            <div className="flex items-center gap-2">
              <span className="text-[var(--color-text-secondary)]">Status:</span>
              {shipMode === 'rajaongkir' ? (
                <Badge tone="green">RajaOngkir V2 aktif</Badge>
              ) : shipMode === 'simulation' ? (
                <Badge tone="amber">Simulasi kurir</Badge>
              ) : (
                <Badge tone="gray">Tarif tetap koperasi</Badge>
              )}
            </div>
            <p className="text-[var(--color-text-secondary)]">
              Asal gudang: <span className="font-medium text-[var(--color-text-primary)]">{rajaConfig?.originLabel ?? shippingOriginLabel()}</span>
            </p>
            <p className="text-[var(--color-text-secondary)]">
              Isi <span className="font-mono text-xs">RAJAONGKIR_API_KEY</span> dan <span className="font-mono text-xs">RAJAONGKIR_ORIGIN_ID</span> di{' '}
              <span className="font-mono text-xs">.env.local</span> untuk tarif live JNE, POS, TIKI, SiCepat, dan J&amp;T.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
