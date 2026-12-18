import type React from 'react';

import { SiteFooter } from '@/components/shop/site-footer';
import { SiteHeader } from '@/components/shop/site-header';
import { getCurrentUser } from '@/lib/auth/session';
import { cartCount } from '@/lib/cart';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function ShopLayout({ children }: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser()]);
  const items = user ? await cartCount(user.id) : 0;
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader storeName={settings.storeName} user={user} cartItems={items} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <SiteFooter settings={settings} />
    </div>
  );
}
