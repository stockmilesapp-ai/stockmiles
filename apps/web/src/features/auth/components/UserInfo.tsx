import type { User } from '@/features/auth/api.ts';

export function UserInfo({ user }: { user: User }) {
  return (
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
    </>
  );
}
