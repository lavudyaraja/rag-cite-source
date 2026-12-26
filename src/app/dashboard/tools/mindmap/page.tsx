import { MindMapTool } from '@/components/tools/pages';

export default async function Page({ searchParams }: PageProps<'/dashboard/tools/mindmap'>) {
  const { doc } = await searchParams;
  return <MindMapTool initialDocument={typeof doc === 'string' ? doc : undefined} />;
}
