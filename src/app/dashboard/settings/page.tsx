import { redirect } from 'next/navigation';
import FormField from '@/components/common/form-field';
import PageFrame, { EmptyState } from '@/components/layout/page-frame';
import { SettingsForm } from '@/components/common/settings-form';
import { getCurrentUser } from '@/lib/auth/auth';

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/auth/sign-in');

  return (
    <PageFrame title="Settings">
      {user.isGuest ? (
        <EmptyState
          text="You are using a guest workspace, which is deleted after 7 days. Create an account to keep your documents and chats."
          href="/auth/sign-up"
          action="Create an account"
        />
      ) : (
        <SettingsForm
          title="Password"
          action="Change password"
          saved="Password changed. Other devices are signed out."
          resetOnSave
        >
          <FormField label="Current password" name="currentPassword" type="password" autoComplete="current-password" required />
          <FormField
            label="New password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            hint="At least 8 characters."
            required
          />
        </SettingsForm>
      )}
    </PageFrame>
  );
}
