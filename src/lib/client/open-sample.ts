import { api, errorText } from './api-client';
import { authRequest, enterApp } from '@/lib/auth/auth-client';

/**
 * Opens a chat about the sample PDF, signing in as a guest if needed.
 * Resolves to an error message, or null once the app is loading.
 */
export async function openSample(question?: string): Promise<string | null> {
  const problem = await authRequest('guest');
  if (problem) return problem;
  try {
    const { documentId } = await api<{ documentId: string }>('/api/documents/sample', { method: 'POST' });
    const params = new URLSearchParams({ doc: documentId });
    if (question) params.set('q', question);
    enterApp(`/dashboard/chat?${params}`);
    return null;
  } catch (err) {
    return errorText(err);
  }
}
