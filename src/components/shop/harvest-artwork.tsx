import { Package } from 'lucide-react';

const PHOTOS: Array<[RegExp, string]> = [
  [/sawi|pak choi|bok choy/i, 'sawi'],
  [/wortel/i, 'wortel'],
  [/kangkung/i, 'kangkung'],
  [/bayam/i, 'bayam'],
  [/cabai.*hijau|cabe.*hijau/i, 'cabai-hijau'],
  [/cabai|cabe/i, 'cabai-merah'],
  [/bawang/i, 'bawang'],
  [/tomat/i, 'tomat'],
  [/terong|terung/i, 'terong'],
  [/jagung/i, 'jagung'],
  [/kacang/i, 'kacang'],
  [/pisang/i, 'pisang'],
  [/rambutan/i, 'rambutan'],
  [/beras.*medium|beras.*menengah/i, 'beras-medium'],
  [/beras/i, 'beras'],
  [/madu/i, 'madu'],
  [/kopi/i, 'kopi'],
  [/gula aren/i, 'gula-aren'],
  [/emping/i, 'emping'],
];

/** Local photographs used when a product has no uploaded image. */
export function HarvestArtwork({ name }: { name: string }): React.JSX.Element {
  const photo = PHOTOS.find(([pattern]) => pattern.test(name))?.[1];
  if (!photo) {
    return (
      <div role="img" aria-label={`Foto ${name} belum tersedia`} className="grid h-full w-full place-content-center justify-items-center gap-2 bg-[var(--color-brand-50)] text-[var(--color-brand-700)]">
        <Package className="h-8 w-8" aria-hidden />
        <span className="text-xs">Foto belum tersedia</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/harvest/${photo}.jpg`} alt={name} className="h-full w-full object-cover" loading="lazy" />;
}
