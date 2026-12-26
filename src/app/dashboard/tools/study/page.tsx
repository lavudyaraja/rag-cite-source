import { StudyTool } from '@/components/tools/pages';

export default async function Page({ searchParams }: PageProps<'/dashboard/tools/study'>) {
  const { doc } = await searchParams;
  return <StudyTool initialDocument={typeof doc === 'string' ? doc : undefined} />;
}
