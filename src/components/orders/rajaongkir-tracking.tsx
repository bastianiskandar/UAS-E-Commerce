'use client';

import { LoaderCircle, MapPin, RefreshCw, Truck } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Badge, Card } from '@/components/ui/display';
import { buttonClass } from '@/components/ui/button';
import type { WaybillTracking } from '@/lib/shipping/rajaongkir';

export function RajaOngkirTracking({ orderCode, trackingNumber, enabled }: { orderCode: string; trackingNumber: string; enabled: boolean }): ReactNode {
  const [tracking, setTracking] = useState<WaybillTracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = async (): Promise<void> => {
    const accepted = window.confirm(
      'Untuk mengambil status resi, sistem akan mengirim nomor resi dan 5 digit terakhir nomor HP penerima ke RajaOngkir. Lanjutkan?',
    );
    if (!accepted) return;

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderCode)}/tracking`, { cache: 'no-store' });
      const body = (await response.json()) as WaybillTracking & { error?: string };
      if (!response.ok) throw new Error(body.error || 'Gagal mengambil status pengiriman.');
      setTracking(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mengambil status pengiriman.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-[var(--color-brand-700)]" aria-hidden />
            <h2 className="font-semibold">Pelacakan pengiriman</h2>
          </div>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Resi <span className="font-mono font-medium text-[var(--color-text-primary)]">{trackingNumber}</span>
          </p>
        </div>
        {enabled ? (
          <button type="button" disabled={loading} onClick={() => void refresh()} className={buttonClass('outline', 'sm')}>
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
            {tracking ? 'Perbarui status' : 'Lacak paket'}
          </button>
        ) : (
          <Badge tone="amber">API RajaOngkir belum dihubungkan</Badge>
        )}
      </div>

      {!enabled && <p className="text-sm text-[var(--color-text-secondary)]">Status langsung tersedia setelah pengurus mengisi kunci API RajaOngkir.</p>}
      {error && <p role="alert" className="rounded-xl bg-[var(--color-danger-100)] px-3 py-2 text-sm text-[var(--color-danger-400)]">{error}</p>}
      {tracking && (
        <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={tracking.delivered ? 'green' : 'blue'}>{tracking.status}</Badge>
            <span className="text-sm text-[var(--color-text-secondary)]">{tracking.courier}</span>
          </div>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-text-muted)]">
            <span>{tracking.origin}</span><span aria-hidden>→</span><MapPin className="h-3.5 w-3.5" aria-hidden /><span>{tracking.destination}</span>
          </p>
          {tracking.manifest.length > 0 ? (
            <ol className="space-y-3 border-l border-[var(--color-border)] pl-4">
              {tracking.manifest.map((event, index) => (
                <li key={`${event.date}-${event.time}-${index}`} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--color-brand-600)] ring-4 ring-[var(--color-surface-card)]" />
                  <p className="font-medium">{event.description}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">{[event.date, event.time, event.city].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-[var(--color-text-secondary)]">Belum ada riwayat pergerakan dari kurir.</p>
          )}
        </div>
      )}
    </Card>
  );
}
