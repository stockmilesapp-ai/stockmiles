import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useAuthStore } from '@/features/auth/authStore.ts';
import { AppStatusBar } from '@/shared/components/AppStatusBar.tsx';

export function RootLayout() {
  const load = useAuthStore((store) => store.load);

  // Once, when the app opens: who is signed in?
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <AppStatusBar />
      <Outlet />
    </>
  );
}
