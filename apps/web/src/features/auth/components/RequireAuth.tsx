import { Navigate, Outlet } from 'react-router';
import { useAuthStore } from '@/features/auth/authStore.ts';
import { AuthLayout } from '@/features/auth/components/AuthLayout.tsx';
import { WaitingPage } from '@/features/auth/pages/WaitingPage.tsx';

// The watchman: only an active, signed-in user reaches the pages inside.
export function RequireAuth() {
  const auth = useAuthStore((store) => store.auth);
  const load = useAuthStore((store) => store.load);

  switch (auth.status) {
    case 'checking':
      return (
        <AuthLayout>
          <p role="status">Checking…</p>
        </AuthLayout>
      );
    case 'failed':
      return (
        <AuthLayout>
          <p role="alert">{auth.message}</p>
          <button type="button" onClick={load} className="font-semibold text-primary underline">
            Try again
          </button>
        </AuthLayout>
      );
    case 'signedOut':
      return <Navigate to="/login" replace />;
    case 'signedIn':
      return auth.user.status === 'active' ? <Outlet /> : <WaitingPage user={auth.user} />;
  }
}
