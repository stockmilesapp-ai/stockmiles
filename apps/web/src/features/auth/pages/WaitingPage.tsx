import { Link } from 'react-router';
import type { User } from '@/features/auth/api.ts';
import { useAuthStore } from '@/features/auth/authStore.ts';
import { AuthLayout } from '@/features/auth/components/AuthLayout.tsx';
import { LogoutButton } from '@/features/auth/components/LogoutButton.tsx';
import { UserInfo } from '@/features/auth/components/UserInfo.tsx';

// Signed in, but this email is not linked to a shop yet.
export function WaitingPage({ user }: { user: User }) {
  const load = useAuthStore((store) => store.load);

  return (
    <AuthLayout>
      <UserInfo user={user} />
      <p>
        This email is not linked to a shop yet. Ask the shop owner to add it, or{' '}
        <Link to="/#contact" className="font-semibold text-primary underline">
          request a demo
        </Link>
        .
      </p>
      <button
        type="button"
        onClick={load}
        className="min-h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground"
      >
        Check again
      </button>
      <LogoutButton />
    </AuthLayout>
  );
}
