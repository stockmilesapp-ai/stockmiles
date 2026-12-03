import { create } from 'zustand';
import {
  ApiError,
  errorMessage,
  fetchMe,
  onSessionEnded,
  signInWithGoogle,
  signOut,
  type User,
} from './api.ts';
import {
  forgetLastUser,
  isLogoutPending,
  readLastUser,
  saveLastUser,
  setLogoutPending,
} from './authCache.ts';

export type Auth =
  | { status: 'checking' }
  | { status: 'signedOut' }
  // offline: the server could not be reached, so this is the last user it confirmed here.
  | { status: 'signedIn'; user: User; offline?: true }
  | { status: 'failed'; message: string };

type AuthStore = {
  auth: Auth;
  load: () => Promise<void>;
  signIn: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const isNoConnection = (error: unknown) => error instanceof ApiError && error.code === 'NETWORK';

// Every change of who is signed in goes through these two, so the device copy never goes stale.
function signedIn(user: User): Auth {
  saveLastUser(user);
  setLogoutPending(false); // a new login replaced the old session cookie
  return { status: 'signedIn', user };
}
function signedOut(): Auth {
  forgetLastUser();
  return { status: 'signedOut' };
}

// Who is signed in on this device. One place for the whole app.
export const useAuthStore = create<AuthStore>((set, get) => ({
  auth: { status: 'checking' },

  load: async () => {
    // A recheck while signed in is quiet: the open page is not swapped for "Checking…".
    if (get().auth.status !== 'signedIn') set({ auth: { status: 'checking' } });

    // A logout made offline goes to the server first. Until it lands, stay signed out:
    // asking /api/me now would let the old cookie sign the user back in.
    if (isLogoutPending()) {
      try {
        await signOut();
        setLogoutPending(false);
      } catch {
        set({ auth: signedOut() });
        return;
      }
    }

    try {
      const user = await fetchMe();
      set({ auth: user ? signedIn(user) : signedOut() });
    } catch (error) {
      const saved = isNoConnection(error) ? readLastUser() : null;
      if (saved) set({ auth: { status: 'signedIn', user: saved, offline: true } });
      else if (get().auth.status !== 'signedIn') {
        set({ auth: { status: 'failed', message: errorMessage(error) } });
      }
    }
  },

  signIn: async (credential) => {
    const user = await signInWithGoogle(credential);
    set({ auth: signedIn(user) });
  },

  signOut: async () => {
    try {
      await signOut();
    } catch (error) {
      // No connection: sign out on this device now, and tell the server when it is back.
      if (!isNoConnection(error)) throw error;
      setLogoutPending(true);
    }
    set({ auth: signedOut() });
  },
}));

// Any API answer "not signed in" means this device's session is gone: show the login page.
onSessionEnded(() => useAuthStore.setState({ auth: signedOut() }));
