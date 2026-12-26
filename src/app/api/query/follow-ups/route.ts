import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { generateChatCompletion } from '@/lib/ai/llm-provider';

/** POST { question, answer }: up to three questions worth asking next. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { question, answer } = await request.json().catch(() => ({}));
  if (typeof question !== 'string' || typeof answer !== 'string') {
    return NextResponse.json({ success: false, error: 'question and answer are required' }, { status: 400 });
  }

  try {
    const { text } = await generateChatCompletion({
      jsonMode: true,
      prompt: `A reader asked a question about a document and got the answer below.
Suggest 3 short follow-up questions the same document is likely to answer.
Write them in the language of the question, at most 12 words each.

Question: ${question.slice(0, 500)}
Answer: ${answer.slice(0, 3000)}

Return ONLY a JSON array of 3 strings.`,
    });
    const parsed: unknown = JSON.parse(text.match(/\[[\s\S]*\]/)?.[0] ?? '[]');
    const followUps = Array.isArray(parsed)
      ? parsed.filter((q): q is string => typeof q === 'string').slice(0, 3)
      : [];
    return NextResponse.json({ success: true, followUps });
  } catch (err) {
    console.error('Follow-up suggestions failed:', err);
    return NextResponse.json({ success: false, error: 'No suggestions available.' }, { status: 502 });
  }
}
