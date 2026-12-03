import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useAuthStore } from '@/features/auth/authStore.ts';
import { AppStatusBar } from '@/shared/components/AppStatusBar.tsx';

export function RootLayout() {
  const load = useAuthStore((store) => store.load);

  // When the app opens, and again each time the connection comes back: who is signed in?
  useEffect(() => {
    load();
    window.addEventListener('online', load);
    return () => window.removeEventListener('online', load);
  }, [load]);

  return (
    <>
      <AppStatusBar />
      <Outlet />
    </>
  );
}
