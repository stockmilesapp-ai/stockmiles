import { useState } from 'react';
import { errorMessage } from '@/features/auth/api.ts';
import { useAuthStore } from '@/features/auth/authStore.ts';

export function LogoutButton() {
  const signOut = useAuthStore((store) => store.signOut);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleClick() {
    setBusy(true);
    setError('');
    try {
      await signOut();
      window.google?.accounts.id.disableAutoSelect();
    } catch (reason) {
      setError(errorMessage(reason));
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="min-h-11 rounded-full border-2 border-foreground/20 px-6 font-semibold disabled:opacity-50"
      >
        Log out
      </button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </>
  );
}
