import type { ReactNode } from 'react';
import { Link } from 'react-router';

// The logo and one white card in the middle of the screen.
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 text-foreground">
      <Link to="/" className="flex items-center gap-2 text-2xl font-bold">
        <img src="/logo-mark.svg" alt="" className="size-14" />
        <span>
          <span className="text-primary">Stock</span>
          <span className="text-secondary">Miles</span>
        </span>
      </Link>
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl bg-surface p-8 text-center shadow-xl">
        {children}
      </div>
    </main>
  );
}
