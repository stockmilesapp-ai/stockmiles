import { type HealthResponse, healthResponse } from '@stockmiles/shared';
import { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'ok' | 'error';
type DbStatus = HealthResponse['db'] | 'unknown';

export function HomePage() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');
  const [dbStatus, setDbStatus] = useState<DbStatus>('unknown');

  useEffect(() => {
    fetch('/api/health')
      // A 503 still has a JSON body that says which part failed, so parse it too.
      .then((response) => response.json())
      .then((body) => {
        const health = healthResponse.parse(body);
        setApiStatus('ok');
        setDbStatus(health.db);
      })
      .catch(() => setApiStatus('error'));
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-foreground">
      <img src="/logo-mark.svg" alt="" className="size-28" />
      <h1 className="text-3xl font-bold">
        <span className="text-primary">Stock</span>
        <span className="text-secondary">Miles</span>
      </h1>
      <p className="text-muted-foreground">Retail POS &amp; Inventory</p>
      <p className="max-w-md text-center">
        StockMiles helps retail businesses manage purchase trips, inventory, stores and billing in
        one app. Staff sign in with Google; we use your name, email and picture to sign you in and
        identify you. See our Privacy Policy.
      </p>
      <div className="text-center text-sm">
        <p className={apiStatus === 'error' ? 'text-danger' : 'text-success'}>API: {apiStatus}</p>
        <p className={dbStatus === 'ok' ? 'text-success' : 'text-danger'}>Database: {dbStatus}</p>
      </div>
      {/* Plain links: these are static pages in public/, not React Router routes. */}
      <footer className="flex gap-4 text-sm text-muted-foreground">
        <a href="/privacy.html" className="underline">
          Privacy Policy
        </a>
        <a href="/terms.html" className="underline">
          Terms of Service
        </a>
      </footer>
    </main>
  );
}
