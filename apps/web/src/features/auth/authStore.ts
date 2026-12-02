import { create } from 'zustand';
import {
  errorMessage,
  fetchMe,
  onSessionEnded,
  signInWithGoogle,
  signOut,
  type User,
} from './api.ts';

export type Auth =
  | { status: 'checking' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User }
  | { status: 'failed'; message: string };

type AuthStore = {
  auth: Auth;
  load: () => Promise<void>;
  signIn: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
};

// Who is signed in on this device. One place for the whole app.
export const useAuthStore = create<AuthStore>((set) => ({
  auth: { status: 'checking' },

  load: async () => {
    set({ auth: { status: 'checking' } });
    try {
      const user = await fetchMe();
      set({ auth: user ? { status: 'signedIn', user } : { status: 'signedOut' } });
    } catch (error) {
      set({ auth: { status: 'failed', message: errorMessage(error) } });
    }
  },

  signIn: async (credential) => {
    const user = await signInWithGoogle(credential);
    set({ auth: { status: 'signedIn', user } });
  },

  signOut: async () => {
    await signOut();
    set({ auth: { status: 'signedOut' } });
  },
}));

// Any API answer "not signed in" means this device's session is gone: show the login page.
onSessionEnded(() => useAuthStore.setState({ auth: { status: 'signedOut' } }));
