import type { ReactNode } from 'react';

interface VegProps {
  className?: string;
}

/** Lush Sawi Hijau / Pakcoy illustration matching Coopera's earthy green palette. */
export function SawiIllustration({ className }: VegProps): ReactNode {
  return (
    <svg viewBox="0 0 180 180" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sawi-leaf-dark" x1="30" y1="20" x2="140" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5a9e5a" />
          <stop offset="55%" stopColor="#2d6a2d" />
          <stop offset="100%" stopColor="#1e4a1e" />
        </linearGradient>
        <linearGradient id="sawi-leaf-bright" x1="50" y1="15" x2="130" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a8d0a8" />
          <stop offset="45%" stopColor="#5a9e5a" />
          <stop offset="100%" stopColor="#2d6a2d" />
        </linearGradient>
        <linearGradient id="sawi-stem" x1="90" y1="70" x2="90" y2="165" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d4e8d4" />
          <stop offset="100%" stopColor="#f0f7f0" />
        </linearGradient>
      </defs>
      {/* Outer left & right leaves */}
      <path d="M72 135C40 120 24 85 32 52C38 28 62 24 78 46C88 60 88 102 82 135Z" fill="url(#sawi-leaf-dark)" />
      <path d="M108 135C140 120 156 85 148 52C142 28 118 24 102 46C92 60 92 102 98 135Z" fill="url(#sawi-leaf-dark)" />
      {/* Center lush leaf */}
      <path d="M90 142C60 122 52 72 64 38C72 16 108 16 116 38C128 72 120 122 90 142Z" fill="url(#sawi-leaf-bright)" />
      {/* Crisp leaf veins */}
      <path d="M90 145V44M90 88L72 68M90 72L108 54M90 105L110 88" stroke="#d4e8d4" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      {/* Bulbous crisp pakcoy/sawi stem */}
      <path d="M68 118C68 144 76 164 90 164C104 164 112 144 112 118C104 126 97 128 90 128C83 128 76 126 68 118Z" fill="url(#sawi-stem)" />
      <path d="M76 128C77 146 82 158 90 158C98 158 103 146 104 128" stroke="#a8d0a8" strokeWidth="2" strokeLinecap="round" />
      {/* Dew drops */}
      <circle cx="76" cy="54" r="3.5" fill="#f0f7f0" opacity="0.85" />
      <circle cx="116" cy="64" r="2.5" fill="#f0f7f0" opacity="0.75" />
      <circle cx="52" cy="70" r="2.5" fill="#d4e8d4" opacity="0.7" />
    </svg>
  );
}

/** Curly red chili peppers (Cabai Merah Keriting). */
export function CabaiIllustration({ className }: VegProps): ReactNode {
  return (
    <svg viewBox="0 0 160 160" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cabai-body" x1="35" y1="35" x2="125" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="55%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
      {/* Back chili */}
      <path d="M98 44C122 54 134 86 124 118C118 136 102 144 98 136C106 118 108 92 94 64C90 56 92 48 98 44Z" fill="#b91c1c" />
      {/* Main curved chili */}
      <path d="M62 42C82 40 100 60 102 88C104 116 86 142 62 146C56 147 54 140 60 135C76 122 80 102 74 80C68 62 56 54 54 47C53 43 57 42 62 42Z" fill="url(#cabai-body)" />
      {/* Gloss highlight */}
      <path d="M74 58C86 70 90 92 84 116" stroke="#fca5a5" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
      {/* Calyx & stems */}
      <path d="M54 46C50 38 42 32 34 30M54 46C56 36 62 28 70 24" stroke="#5a9e5a" strokeWidth="4" strokeLinecap="round" />
      <path d="M48 47C54 39 66 38 71 45C64 50 56 52 48 47Z" fill="#3a7a3a" />
      <path d="M91 48C95 40 105 38 110 44C104 50 97 52 91 48Z" fill="#3a7a3a" />
    </svg>
  );
}

/** Ripe cooperative tomato (Tomat Merah). */
export function TomatIllustration({ className }: VegProps): ReactNode {
  return (
    <svg viewBox="0 0 160 160" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="tomat-grad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(66 64) rotate(55) scale(64)">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#b91c1c" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="90" rx="52" ry="46" fill="url(#tomat-grad)" />
      <ellipse cx="62" cy="70" rx="14" ry="8" transform="rotate(-24 62 70)" fill="#fecaca" opacity="0.55" />
      {/* Star calyx */}
      <path d="M80 46L70 30L80 38L96 26L86 43L106 46L87 52L94 64L80 54L65 63L73 51L54 46L74 44Z" fill="#3a7a3a" />
      <path d="M80 42C81 30 85 22 92 18" stroke="#5a9e5a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Organic carrots (Wortel Segar). */
export function WortelIllustration({ className }: VegProps): ReactNode {
  return (
    <svg viewBox="0 0 160 160" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="wortel-body" x1="45" y1="50" x2="115" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="60%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>
      {/* Leafy tops */}
      <path d="M98 54C108 32 124 22 134 26M94 52C94 30 102 18 112 16M90 56C82 36 82 22 88 14" stroke="#5a9e5a" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="122" cy="28" r="7" fill="#3a7a3a" opacity="0.85" />
      <circle cx="106" cy="22" r="6" fill="#5a9e5a" opacity="0.9" />
      {/* Tapered carrot */}
      <path d="M82 44C96 42 110 56 106 70L54 142C49 148 40 144 43 136L72 56C74 48 78 44 82 44Z" fill="url(#wortel-body)" />
      <path d="M77 68L92 75M68 88L82 94M60 108L71 112" stroke="#fed7aa" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

/** Fresh spinach leaves (Bayam Hijau). */
export function BayamIllustration({ className }: VegProps): ReactNode {
  return (
    <svg viewBox="0 0 160 160" fill="none" className={className} aria-hidden="true">
      <path d="M74 118C44 106 32 70 46 42C56 22 84 26 92 48C100 72 90 104 74 118Z" fill="#2d6a2d" />
      <path d="M94 122C122 112 136 78 122 50C112 30 88 34 80 56C72 78 80 108 94 122Z" fill="#5a9e5a" />
      <path d="M80 128C62 116 58 84 72 60C82 42 104 46 108 66C112 88 98 116 80 128Z" fill="#3a7a3a" />
      <path d="M80 128L76 148M94 122L90 146M74 118L72 142" stroke="#a8d0a8" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M83 116L88 64M66 98L64 52" stroke="#d4e8d4" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

