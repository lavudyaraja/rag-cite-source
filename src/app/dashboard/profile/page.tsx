import { redirect } from 'next/navigation';
import FormField from '@/components/common/form-field';
import PageFrame, { EmptyState } from '@/components/layout/page-frame';
import { SettingsForm } from '@/components/common/settings-form';
import { getCurrentUser } from '@/lib/auth/auth';
import { sql } from '@/lib/db/db';

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/auth/sign-in');

  const [totals] = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM documents WHERE user_id = ${user.id}) AS documents,
      (SELECT COUNT(*)::int FROM query_logs WHERE user_id = ${user.id}) AS questions,
      (SELECT COUNT(*)::int FROM bookmarks WHERE user_id = ${user.id}) AS bookmarks
  `;

  return (
    <PageFrame title="My profile" description={user.email ?? undefined}>
      <dl className="mb-12 flex flex-wrap gap-x-14 gap-y-6">
        {Object.entries(totals).map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="capitalize text-muted-foreground">{label}</dt>
            <dd className="text-3xl font-bold tabular-nums tracking-tight">{String(value)}</dd>
          </div>
        ))}
      </dl>
      {user.isGuest ? (
        <EmptyState
          text="You are using a guest workspace, which is deleted after 7 days. Create an account to keep your documents and chats."
          href="/auth/sign-up"
          action="Create an account"
        />
      ) : (
        <SettingsForm title="Name" action="Save name" saved="Name saved.">
          <FormField label="Name" name="name" autoComplete="name" defaultValue={user.name} maxLength={80} required />
        </SettingsForm>
      )}
    </PageFrame>
  );
}
