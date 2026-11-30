// Google's sign-in script, loaded only when the login page opens.
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
  disableAutoSelect(): void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

let loading: Promise<GoogleIdentity> | undefined;

export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const identity = window.google?.accounts.id;
      if (identity) resolve(identity);
      else script.onerror?.('Google sign-in did not start');
    };
    script.onerror = () => {
      script.remove();
      loading = undefined; // the next try loads it again
      reject(new Error('Google sign-in did not load'));
    };
    document.head.append(script);
  });
  return loading;
}
