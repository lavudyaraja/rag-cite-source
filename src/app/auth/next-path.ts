/** Only allows redirects back into the dashboard, never to another site. */
export function safeNextPath(value: string | string[] | undefined): string {
  return typeof value === 'string' && /^\/dashboard(\/[\w-]+)*$/.test(value)
    ? value
    : '/dashboard/documents';
}
