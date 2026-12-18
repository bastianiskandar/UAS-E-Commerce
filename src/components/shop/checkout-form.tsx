'use client';

import { LoaderCircle, MapPin, PackageCheck, Search, Store, Truck } from 'lucide-react';
import { useActionState, useEffect, useId, useState, type ReactNode } from 'react';

import { checkoutAction } from '@/app/actions/shop';
import { Alert, PhoneInput, SubmitButton, TextArea, TextInput, inputClass } from '@/components/ui/form';
import { formatRupiah } from '@/lib/format';
import type { ShippingDestination, ShippingMode, ShippingOption } from '@/lib/shipping/rajaongkir';
import { cn } from '@/lib/utils';
import type { ActionResult } from '@/lib/validation';

export function CheckoutForm({
  subtotal,
  deliveryFee,
  pickupNote,
  shippingMode,
  originLabel,
  weightGrams,
  defaults,
}: {
  subtotal: number;
  deliveryFee: number;
  pickupNote: string;
  shippingMode: ShippingMode;
  originLabel: string;
  weightGrams: number;
  defaults: { name: string; phone: string; address: string; cityQuery: string };
}): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(checkoutAction, null);
  const [fulfillment, setFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};

  // RajaOngkir state
  const searchInputId = useId();
  const [destQuery, setDestQuery] = useState(defaults.cityQuery);
  const [searchingDest, setSearchingDest] = useState(false);
  const [destResults, setDestResults] = useState<ShippingDestination[]>([]);
  const [destError, setDestError] = useState<string | null>(null);
  const [selectedDest, setSelectedDest] = useState<ShippingDestination | null>(null);

  const [loadingRates, setLoadingRates] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [selectedOption, setSelectedOption] = useState<ShippingOption | null>(null);

  const useRajaOngkir = shippingMode !== 'flat';

  const searchDestinations = async (q: string): Promise<void> => {
    const clean = q.trim();
    if (clean.length < 2) {
      setDestResults([]);
      setDestError('Ketik minimal 2 huruf nama kota, kecamatan, atau kode pos.');
      return;
    }
    setDestError(null);
    setSearchingDest(true);
    try {
      const res = await fetch(`/api/shipping/destinations?q=${encodeURIComponent(clean)}`);
      const body = (await res.json()) as { results?: ShippingDestination[]; error?: string };
      if (!res.ok) throw new Error(body.error || 'Gagal mencari tujuan.');
      setDestResults(body.results ?? []);
      if (!(body.results ?? []).length) {
        setDestError('Tujuan tidak ditemukan. Coba kata kunci kota atau kecamatan lain (mis. Serang, Jakarta, Bandung).');
      }
    } catch (err) {
      setDestError(err instanceof Error ? err.message : 'Gagal menghubungi layanan RajaOngkir.');
    } finally {
      setSearchingDest(false);
    }
  };

  const fetchRates = async (dest: ShippingDestination): Promise<void> => {
    setSelectedDest(dest);
    setDestResults([]);
    setDestQuery(dest.label);
    setSelectedOption(null);
    setOptions([]);
    setRateError(null);
    setLoadingRates(true);
    try {
      const res = await fetch('/api/shipping/cost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destinationId: dest.id }),
      });
      const body = (await res.json()) as { options?: ShippingOption[]; error?: string };
      if (!res.ok) throw new Error(body.error || 'Gagal menghitung ongkos kirim.');
      const list = body.options ?? [];
      setOptions(list);
      if (list[0]) setSelectedOption(list[0]);
      else setRateError('Belum ada layanan kurir tersedia untuk tujuan ini.');
    } catch (err) {
      setRateError(err instanceof Error ? err.message : 'Gagal menghitung ongkos kirim.');
    } finally {
      setLoadingRates(false);
    }
  };

  // Auto-suggest initial destinations if user profile already has a city
  useEffect(() => {
    if (useRajaOngkir && defaults.cityQuery.trim().length >= 2) {
      void searchDestinations(defaults.cityQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computedFee =
    fulfillment === 'pickup'
      ? 0
      : useRajaOngkir
        ? (selectedOption?.cost ?? 0)
        : deliveryFee;

  const option = (value: 'delivery' | 'pickup', title: string, note: string, Icon: typeof Truck): ReactNode => (
    <label
      className={cn(
        'flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors',
        fulfillment === value ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)]' : 'border-[var(--color-border)] hover:border-[var(--color-brand-400)]',
      )}
    >
      <input
        type="radio"
        name="fulfillment"
        value={value}
        checked={fulfillment === value}
        onChange={() => setFulfillment(value)}
        className="mt-1 accent-[var(--color-brand-600)]"
      />
      <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--color-brand-700)]" aria-hidden />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-[var(--color-text-secondary)]">{note}</span>
      </span>
    </label>
  );

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <input type="hidden" name="destinationId" value={fulfillment === 'delivery' ? selectedDest?.id ?? '' : ''} />
      <input type="hidden" name="destinationLabel" value={fulfillment === 'delivery' ? selectedDest?.label ?? '' : ''} />

      <div className="space-y-6">
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Cara menerima pesanan</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {option(
              'delivery',
              'Kirim via kurir (RajaOngkir)',
              useRajaOngkir
                ? selectedOption
                  ? `${selectedOption.courierName} ${selectedOption.service} · ${formatRupiah(selectedOption.cost)}`
                  : 'Hitung ongkir sesuai tujuan'
                : `Ongkir ${formatRupiah(deliveryFee)}`,
              Truck,
            )}
            {option('pickup', 'Ambil di koperasi', 'Gratis', Store)}
          </div>
          {fulfillment === 'pickup' && <p className="mt-3 text-sm text-[var(--color-text-secondary)]">{pickupNote}</p>}
        </section>

        {fulfillment === 'delivery' && useRajaOngkir && (
          <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Ongkos kirim RajaOngkir</h2>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Dikirim dari <span className="font-medium text-[var(--color-text-primary)]">{originLabel}</span> · Estimasi berat{' '}
                  <span className="font-mono">{(weightGrams / 1000).toFixed(1)} kg</span>
                </p>
              </div>
              {shippingMode === 'simulation' && (
                <span className="rounded-full bg-[var(--color-amber-100)] px-2.5 py-1 text-xs font-semibold text-[#92400e]">
                  Mode simulasi ongkir
                </span>
              )}
            </div>

            <div>
              <label htmlFor={searchInputId} className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
                Cari kecamatan / kota / kode pos tujuan <span className="text-[var(--color-danger-400)]">*</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
                  <input
                    id={searchInputId}
                    type="search"
                    value={destQuery}
                    onChange={(e) => setDestQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void searchDestinations(destQuery);
                      }
                    }}
                    placeholder="Contoh: Serang, Kebayoran, Bandung, 42116"
                    className={cn(inputClass, 'pl-10')}
                    autoComplete="address-level2"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void searchDestinations(destQuery)}
                  disabled={searchingDest}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--color-brand-600)] bg-[var(--color-brand-600)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-brand-700)] disabled:opacity-60"
                >
                  {searchingDest ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
                  Cari
                </button>
              </div>
              {destError && <p className="mt-1.5 text-sm text-[var(--color-danger-400)]">{destError}</p>}
            </div>

            {destResults.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--color-text-secondary)]">Pilih lokasi tujuan:</p>
                <div className="grid max-h-52 gap-1.5 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
                  {destResults.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => void fetchRates(d)}
                      className="flex items-start gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--color-brand-50)] hover:text-[var(--color-brand-900)]"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
                      <span>{d.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedDest && (
              <div className="rounded-xl border border-[var(--color-brand-200)] bg-[var(--color-brand-50)]/60 p-3 text-sm">
                <span className="font-medium text-[var(--color-brand-900)]">Tujuan dipilih: </span>
                <span className="text-[var(--color-brand-800)]">{selectedDest.label}</span>
              </div>
            )}

            {loadingRates && (
              <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                <LoaderCircle className="h-4 w-4 animate-spin text-[var(--color-brand-600)]" aria-hidden />
                Menghitung tarif kurir dari RajaOngkir…
              </div>
            )}

            {rateError && <Alert tone="error">{rateError}</Alert>}

            {options.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-semibold text-[var(--color-text-primary)]">Pilih layanan kurir</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {options.map((opt) => {
                    const checked = selectedOption?.optionKey === opt.optionKey;
                    return (
                      <label
                        key={opt.optionKey}
                        className={cn(
                          'flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors',
                          checked
                            ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)]'
                            : 'border-[var(--color-border)] hover:border-[var(--color-brand-400)]',
                        )}
                      >
                        <span className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name="courierOption"
                            value={opt.optionKey}
                            checked={checked}
                            onChange={() => setSelectedOption(opt)}
                            className="mt-1 accent-[var(--color-brand-600)]"
                          />
                          <span>
                            <span className="block text-sm font-semibold">
                              {opt.courierName} · {opt.service}
                            </span>
                            <span className="block text-xs text-[var(--color-text-secondary)]">
                              {opt.description} · Estimasi {opt.etd}
                            </span>
                          </span>
                        </span>
                        <span className="whitespace-nowrap text-sm font-bold text-[var(--color-brand-800)]">
                          {formatRupiah(opt.cost)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </section>
        )}

        <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 sm:p-6">
          <h2 className="font-semibold">Data penerima</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="recipientName" label="Nama penerima" defaultValue={defaults.name} autoComplete="name" required error={errors.recipientName} />
            <PhoneInput name="recipientPhone" label="Nomor HP penerima" defaultValue={defaults.phone} required error={errors.recipientPhone} />
          </div>
          {fulfillment === 'delivery' && (
            <TextArea
              name="address"
              label="Alamat lengkap"
              defaultValue={defaults.address}
              placeholder="Jalan, nomor rumah, RT/RW, patokan rumah"
              autoComplete="street-address"
              error={errors.address}
            />
          )}
          <TextArea name="notes" label="Catatan untuk koperasi (opsional)" placeholder="Misalnya: titip ke satpam, cabai jangan terlalu tua" error={errors.notes} />
        </section>
      </div>

      <aside className="h-fit space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Ringkasan</h2>
        <div className="flex justify-between text-sm">
          <span className="text-[var(--color-text-secondary)]">Subtotal</span>
          <span>{formatRupiah(subtotal)}</span>
        </div>
        <div className="flex justify-between gap-3 text-sm">
          <span className="text-[var(--color-text-secondary)]">
            Ongkos kirim
            {fulfillment === 'delivery' && selectedOption && (
              <span className="block text-xs text-[var(--color-text-muted)]">
                {selectedOption.courierName} {selectedOption.service}
              </span>
            )}
          </span>
          <span className="whitespace-nowrap">
            {fulfillment === 'pickup'
              ? 'Gratis'
              : useRajaOngkir && !selectedOption
                ? 'Pilih kurir'
                : formatRupiah(computedFee)}
          </span>
        </div>
        <div className="flex justify-between border-t border-[var(--color-border)] pt-3 font-bold">
          <span>Total</span>
          <span className="text-[var(--color-brand-800)]">{formatRupiah(subtotal + computedFee)}</span>
        </div>
        {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
        <SubmitButton size="lg" className="w-full" pendingText="Membuat pesanan…">
          <PackageCheck className="h-4 w-4" aria-hidden />
          Buat pesanan
        </SubmitButton>
        <p className="text-xs text-[var(--color-text-muted)]">
          Stok ditahan selama 24 jam untuk Anda. Pembayaran diproses aman lewat Midtrans (QRIS, VA bank, e-wallet).
        </p>
      </aside>
    </form>
  );
}
