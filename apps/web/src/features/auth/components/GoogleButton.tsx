import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage, fetchGoogleClientId } from '@/features/auth/api.ts';
import { loadGoogleIdentity } from '@/features/auth/googleIdentity.ts';

type GoogleButtonProps = { onCredential: (credential: string) => void };

// Google draws this button itself; their sign-in does not accept our own button.
export function GoogleButton({ onCredential }: GoogleButtonProps) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt runs the effect again on "Try again"
  useEffect(() => {
    let cancelled = false;
    async function show() {
      setError('');
      const [clientId, google] = await Promise.all([
        fetchGoogleClientId(),
        loadGoogleIdentity().catch(() => {
          throw new ApiError('NETWORK');
        }),
      ]);
      if (cancelled || !container.current) return;
      google.initialize({
        client_id: clientId,
        callback: ({ credential }) => onCredential(credential),
      });
      container.current.replaceChildren();
      google.renderButton(container.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 260,
      });
    }
    show().catch((reason) => {
      if (!cancelled) setError(errorMessage(reason));
    });
    return () => {
      cancelled = true;
    };
  }, [onCredential, attempt]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={container} className="min-h-11" />
      {error && (
        <>
          <p role="alert" className="text-danger">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setAttempt(attempt + 1)}
            className="font-semibold text-primary underline"
          >
            Try again
          </button>
        </>
      )}
    </div>
  );
}
