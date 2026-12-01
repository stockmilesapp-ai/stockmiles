import { useAuthStore } from '@/features/auth/authStore.ts';
import { AuthLayout } from '@/features/auth/components/AuthLayout.tsx';
import { LogoutButton } from '@/features/auth/components/LogoutButton.tsx';
import { UserInfo } from '@/features/auth/components/UserInfo.tsx';

// Only a placeholder until F5 opens the user's shop here.
export function AppPage() {
  const auth = useAuthStore((store) => store.auth);
  if (auth.status !== 'signedIn') return null; // RequireAuth never lets this happen

  return (
    <AuthLayout>
      <UserInfo user={auth.user} />
      <p>Your shop will open here soon.</p>
      <LogoutButton />
    </AuthLayout>
  );
}
