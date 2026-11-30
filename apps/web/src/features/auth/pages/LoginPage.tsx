import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  errorMessage,
  fetchMe,
  signInWithGoogle,
  signOut,
  type User,
} from '@/features/auth/api.ts';
import { GoogleButton } from '@/features/auth/components/GoogleButton.tsx';

// undefined: still checking; null: nobody is signed in.
type SignedIn = User | null | undefined;

export function LoginPage() {
  const [user, setUser] = useState<SignedIn>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch((reason) => {
        setUser(null);
        setError(errorMessage(reason));
      });
  }, []);

  // Runs one request at a time and shows its error.
  const run = useCallback(async (action: () => Promise<User | null>) => {
    setBusy(true);
    setError('');
    try {
      setUser(await action());
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }, []);

  const handleCredential = useCallback(
    (credential: string) => void run(() => signInWithGoogle(credential)),
    [run],
  );

  function handleSignOut() {
    run(async () => {
      await signOut();
      window.google?.accounts.id.disableAutoSelect();
      return null;
    });
  }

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
        {user === undefined && <p>Checking…</p>}

        {user === null && (
          <>
            <h1 className="text-2xl font-bold">Log in</h1>
            <p className="text-slate-600">Use the Google account your shop knows.</p>
            <GoogleButton onCredential={handleCredential} />
          </>
        )}

        {user && (
          <>
            {user.avatarUrl && (
              <img
                src={user.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-20 rounded-full"
              />
            )}
            <div>
              <h1 className="text-2xl font-bold">{user.fullName}</h1>
              <p className="break-all text-slate-600">{user.email}</p>
            </div>
            {user.status === 'active' ? (
              <p>You are logged in. Your shop will open here soon.</p>
            ) : (
              <p>
                You are logged in, but this email is not linked to a shop yet. Ask the shop owner to
                add it, or{' '}
                <Link to="/#contact" className="font-semibold text-primary underline">
                  request a demo
                </Link>
                .
              </p>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={busy}
              className="min-h-11 rounded-full border-2 border-foreground/20 px-6 font-semibold disabled:opacity-50"
            >
              Log out
            </button>
          </>
        )}

        {busy && <p role="status">Please wait…</p>}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
