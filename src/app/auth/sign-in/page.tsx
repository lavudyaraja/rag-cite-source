import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/auth';
import { APP_NAME } from '@/lib/brand';
import AuthForm from '../AuthForm';
import AuthShell from '../AuthShell';
import { safeNextPath } from '../next-path';

export const metadata: Metadata = { title: `Sign in | ${APP_NAME}` };

export default async function SignInPage({ searchParams }: PageProps<'/auth/sign-in'>) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user && !user.isGuest) redirect(next);

  return (
    <AuthShell title="Sign in" subtitle="Open your documents and chats.">
      <AuthForm mode="sign-in" next={next} />
    </AuthShell>
  );
}
