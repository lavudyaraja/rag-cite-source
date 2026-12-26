import { SummaryTool } from '@/components/tools/pages';

export default async function Page({ searchParams }: PageProps<'/dashboard/tools/summary'>) {
  const { doc } = await searchParams;
  return <SummaryTool initialDocument={typeof doc === 'string' ? doc : undefined} />;
}
