import ChatEngine from '@/components/chat/chat-engine';
import { SUMMARY_PROMPT } from '@/lib/ai/prompts';

const text = (value: string | string[] | undefined) => (typeof value === 'string' && value ? value : undefined);

export default async function ChatPage({ searchParams }: PageProps<'/dashboard/chat'>) {
  const params = await searchParams;
  return (
    <ChatEngine
      key={JSON.stringify(params)}
      sessionId={text(params.session)}
      startNew={params.new === '1'}
      documentId={text(params.doc)}
      documentIds={text(params.docs)?.split(',')}
      firstQuestion={params.ask === 'summary' ? SUMMARY_PROMPT : text(params.q)?.slice(0, 300)}
    />
  );
}
