const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Embeds the rest of a long document, pausing when Gemini's per-minute limit is hit.
 * Resolves to true when done, or false if it gave up; the library offers to continue.
 */
export async function finishIndexing(documentId: string, onProgress: (remaining: number) => void): Promise<boolean> {
  for (let failures = 0; failures < 6; ) {
    const res = await fetch('/api/documents/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (data?.success) {
      if (data.remaining === 0) return true;
      failures = 0;
    } else {
      if (!data?.busy) return false;
      failures++;
      await wait(15_000);
    }
    onProgress(data.remaining);
  }
  return false;
}
