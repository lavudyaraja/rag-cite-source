import { CompareTool } from '@/components/tools/pages';

export default async function Page({ searchParams }: PageProps<'/dashboard/tools/compare'>) {
  const { doc } = await searchParams;
  return <CompareTool initialDocument={typeof doc === 'string' ? doc : undefined} />;
}
