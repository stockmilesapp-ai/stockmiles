import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SystemStatus } from '@/features/home/components/SystemStatus.tsx';
import { CONTACT_EMAIL } from '@/features/home/contact.ts';
import { goToContactForm } from '@/features/home/goToContactForm.ts';

// Plain text, not links: these features and shops have no pages of their own yet.
const product = [
  'Purchase trips',
  'Landed cost',
  'Stock and warehouses',
  'Store transfers',
  'Counter billing (POS)',
  'Trip profit',
];
const shops = [
  'Textile showrooms',
  'Garment shops',
  'Saree and fabric stores',
  'Electronics stores',
  'Multi-store retailers',
  'Franchise stores',
];

const link =
  'inline-block py-1 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-milestone';

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-bold tracking-widest text-milestone uppercase">{title}</h2>
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function textItems(items: string[]) {
  return items.map((item) => (
    <li key={item} className="py-1">
      {item}
    </li>
  ));
}

export function HomeFooter() {
  return (
    <footer className="bg-foreground px-5 pt-14 pb-[max(2rem,env(safe-area-inset-bottom))] text-slate-300 sm:px-10 lg:px-16">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 max-w-md lg:col-span-1">
          <p className="flex items-center gap-2 text-2xl font-bold text-white">
            <span className="rounded-xl bg-white p-1">
              <img src="/logo-mark.svg" alt="" className="size-9" />
            </span>
            StockMiles
          </p>
          <p className="mt-2 font-semibold text-white">You make the trip. We keep track.</p>
          <p className="mt-4">
            StockMiles helps retail businesses manage purchase trips, inventory, stores and billing
            in one app.
          </p>
        </div>

        <Column title="Product">{textItems(product)}</Column>
        <Column title="Made for">{textItems(shops)}</Column>

        <div className="col-span-2 grid grid-cols-2 gap-x-6 gap-y-10 lg:col-span-1 lg:grid-cols-1">
          <Column title="Get started">
            <li>
              <button type="button" onClick={goToContactForm} className={link}>
                Request a demo
              </button>
            </li>
            <li>
              <Link to="/login" className={link}>
                Log in
              </Link>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={link}>
                Email us
              </a>
            </li>
          </Column>
          {/* Plain links: these are static pages in public/, not React Router routes. */}
          <Column title="Legal">
            <li>
              <a href="/privacy.html" className={link}>
                Privacy Policy
              </a>
            </li>
            <li>
              <a href="/terms.html" className={link}>
                Terms of Service
              </a>
            </li>
          </Column>
        </div>
      </div>

      <div className="mx-auto mt-12 max-w-7xl border-t border-white/15 pt-6 text-sm">
        <p className="max-w-3xl">
          Staff sign in with Google; we use your name, email and picture to sign you in and identify
          you. See our{' '}
          <a href="/privacy.html" className="underline hover:text-white">
            Privacy Policy
          </a>
          .
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} StockMiles</p>
          <SystemStatus />
        </div>
      </div>
    </footer>
  );
}
