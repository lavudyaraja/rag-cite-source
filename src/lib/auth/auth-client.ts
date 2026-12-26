type AuthAction = 'login' | 'register' | 'guest' | 'logout' | 'account';

/** Calls an auth endpoint. Resolves to an error message, or null on success. */
export async function authRequest(action: AuthAction, body: object = {}): Promise<string | null> {
  try {
    const res = await fetch(`/api/auth/${action}`, {
      method: action === 'account' ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return data.success ? null : data.error;
  } catch {
    return 'Could not reach the server. Check your connection and try again.';
  }
}

/** Drops anything a previous user left in this browser, then loads the page fresh. */
export function enterApp(path: string): void {
  sessionStorage.clear();
  localStorage.removeItem('rag_user');
  localStorage.removeItem('insightrag:chat-sessions');
  window.location.assign(path);
}
