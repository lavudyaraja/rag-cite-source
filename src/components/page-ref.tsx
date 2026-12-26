/** A page number that opens the original PDF at that page. Other file types show plain text. */
export default function PageRef({
  documentId,
  filename,
  page,
}: {
  documentId: string;
  filename: string;
  page: number | null;
}) {
  if (page === null) return null;
  const className = 'ml-1.5 inline-block whitespace-nowrap rounded-md bg-highlight px-1.5 text-xs font-bold leading-5 text-foreground';
  if (!filename.toLowerCase().endsWith('.pdf')) return <span className={className}>p. {page}</span>;
  return (
    <a
      href={`/api/documents/file?id=${documentId}#page=${page}`}
      target="_blank"
      rel="noopener"
      title={`Open ${filename} at page ${page}`}
      className={`${className} underline-offset-2 hover:underline`}
    >
      p. {page}
    </a>
  );
}
