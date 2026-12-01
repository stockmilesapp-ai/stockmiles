import { useCallback, useState } from 'react';
import { Navigate } from 'react-router';
import { errorMessage } from '@/features/auth/api.ts';
import { useAuthStore } from '@/features/auth/authStore.ts';
import { AuthLayout } from '@/features/auth/components/AuthLayout.tsx';
import { GoogleButton } from '@/features/auth/components/GoogleButton.tsx';

export function LoginPage() {
  const auth = useAuthStore((store) => store.auth);
  const load = useAuthStore((store) => store.load);
  const signIn = useAuthStore((store) => store.signIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCredential = useCallback(
    async (credential: string) => {
      setBusy(true);
      setError('');
      try {
        await signIn(credential);
      } catch (reason) {
        setError(errorMessage(reason));
      } finally {
        setBusy(false);
      }
    },
    [signIn],
  );

  if (auth.status === 'signedIn') return <Navigate to="/app" replace />;

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold">Log in</h1>
      {auth.status === 'checking' && <p role="status">Checking…</p>}
      {auth.status === 'failed' && (
        <>
          <p role="alert">{auth.message}</p>
          <button type="button" onClick={load} className="font-semibold text-primary underline">
            Try again
          </button>
        </>
      )}
      {auth.status === 'signedOut' && (
        <>
          <p className="text-slate-600">Use the Google account your shop knows.</p>
          <GoogleButton onCredential={handleCredential} />
        </>
      )}
      {busy && <p role="status">Please wait…</p>}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </AuthLayout>
  );
}
