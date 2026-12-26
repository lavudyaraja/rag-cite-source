import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/auth';
import { APP_NAME } from '@/lib/brand';
import AuthForm from '../AuthForm';
import AuthShell from '../AuthShell';
import { safeNextPath } from '../next-path';

export const metadata: Metadata = { title: `Create your account | ${APP_NAME}` };

export default async function SignUpPage({ searchParams }: PageProps<'/auth/sign-up'>) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user && !user.isGuest) redirect(next);

  return (
    <AuthShell title="Create your account" subtitle={user ? 'Your guest documents and chats move to the new account.' : 'Keep your documents and chats in one place.'}>
      <AuthForm mode="sign-up" next={next} />
    </AuthShell>
  );
}
