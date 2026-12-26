import { ExtractTool } from '@/components/tools/pages';

export default async function Page({ searchParams }: PageProps<'/dashboard/tools/extract'>) {
  const { doc } = await searchParams;
  return <ExtractTool initialDocument={typeof doc === 'string' ? doc : undefined} />;
}
