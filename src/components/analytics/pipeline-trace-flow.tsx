'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/layout/page-frame';
import type { RagTrace, RetrievedChunk } from '@/types/rag';

type NodeId = 'question' | 'embed' | 'vector' | 'keyword' | 'fusion' | 'prompt' | 'answer';

const NODE = { width: 134, height: 92 };
const CANVAS = { width: 934, height: 292 };
const TOP = 0;
const MIDDLE = 100;
const BOTTOM = 200;
const column = (n: number) => n * 160;

const POSITION: Record<NodeId, { x: number; y: number }> = {
  question: { x: column(0), y: MIDDLE },
  embed: { x: column(1), y: TOP },
  vector: { x: column(2), y: TOP },
  keyword: { x: column(2), y: BOTTOM },
  fusion: { x: column(3), y: MIDDLE },
  prompt: { x: column(4), y: MIDDLE },
  answer: { x: column(5), y: MIDDLE },
};

/** `step` orders the draw-in animation; edges with the same step run in parallel. */
const EDGES: { from: NodeId; to: NodeId; step: number }[] = [
  { from: 'question', to: 'embed', step: 0 },
  { from: 'question', to: 'keyword', step: 0 },
  { from: 'embed', to: 'vector', step: 1 },
  { from: 'vector', to: 'fusion', step: 2 },
  { from: 'keyword', to: 'fusion', step: 2 },
  { from: 'fusion', to: 'prompt', step: 3 },
  { from: 'prompt', to: 'answer', step: 4 },
];

function edgePath(from: NodeId, to: NodeId): string {
  const x1 = POSITION[from].x + NODE.width;
  const y1 = POSITION[from].y + NODE.height / 2;
  const x2 = POSITION[to].x;
  const y2 = POSITION[to].y + NODE.height / 2;
  // Bend close to the source, so long edges run level past the nodes between.
  const bend = Math.min(60, (x2 - x1) / 2);
  return y1 === y2
    ? `M ${x1} ${y1} H ${x2}`
    : from === 'question'
      ? `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x1} ${y2}, ${x1 + bend} ${y2} H ${x2}`
      : `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

const duration = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

function ChunkTable({ chunks }: { chunks: RetrievedChunk[] }) {
  const rank = (value: number | null) => (value === null ? 'Not found' : `#${value}`);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="py-2 pr-4 font-medium">Final rank</th>
            <th className="py-2 pr-4 font-medium">Passage</th>
            <th className="py-2 pr-4 font-medium">Meaning</th>
            <th className="py-2 pr-4 font-medium">Keywords</th>
            <th className="py-2 font-medium">RRF score</th>
          </tr>
        </thead>
        <tbody>
          {chunks.map((chunk, i) => (
            <tr key={chunk.id} className="border-b border-border align-top last:border-0">
              <td className="py-3 pr-4 font-semibold tabular-nums">{i + 1}</td>
              <td className="py-3 pr-4">
                <p className="line-clamp-2 max-w-md">{chunk.content}</p>
                <p className="mt-1 text-muted-foreground">
                  {chunk.filename}, page {chunk.pageNumber}
                </p>
              </td>
              <td className="py-3 pr-4 tabular-nums">{rank(chunk.vectorRank)}</td>
              <td className="py-3 pr-4 tabular-nums">{rank(chunk.textRank)}</td>
              <td className="py-3 tabular-nums">{chunk.rrfScore}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PipelineTraceFlow({ trace }: { trace: RagTrace | null }) {
  const reduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<NodeId>('fusion');

  if (!trace) {
    return <EmptyState text="Ask a question in Chat to see how its answer was found." href="/dashboard/chat" action="Go to chat" />;
  }

  const chunks = trace.retrievedChunks ?? [];
  const byVector = chunks.filter((c) => c.vectorRank !== null).sort((a, b) => a.vectorRank! - b.vectorRank!);
  const byKeyword = chunks.filter((c) => c.textRank !== null).sort((a, b) => a.textRank! - b.textRank!);
  const inPrompt = trace.promptContext?.match(/^\[Source \d+\] File:/gm)?.length ?? 0;
  const queries = trace.expandedQueries?.length || 1;
  const llmMs = trace.llmStreamTimeMs ?? 0;
  const count = (n: number) => `${n} passage${n === 1 ? '' : 's'}`;

  const nodes: Record<NodeId, { label: string; value: string; note: string }> = {
    question: { label: 'Question', value: queries > 1 ? `${queries} phrasings` : '1 phrasing', note: 'Input' },
    embed: { label: 'Embed', value: duration(trace.embeddingTimeMs), note: '768 numbers' },
    vector: { label: 'Vector search', value: count(byVector.length), note: 'By meaning' },
    keyword: { label: 'Keyword search', value: count(byKeyword.length), note: 'By exact words' },
    fusion: { label: 'Rank fusion', value: count(trace.totalChunksFound), note: 'RRF merges both' },
    prompt: { label: 'Prompt', value: inPrompt ? count(inPrompt) : 'Not recorded', note: 'Sent to the model' },
    answer: { label: 'Answer', value: llmMs ? duration(llmMs) : 'No answer', note: trace.llmProvider ?? 'Retrieval only' },
  };

  // What is left over is spent on query expansion, account checks and network.
  const measured = trace.embeddingTimeMs + trace.dbRetrievalTimeMs + llmMs;
  const timings = [
    { label: 'Embedding', ms: trace.embeddingTimeMs, color: '#F59E0B' },
    { label: 'Both searches', ms: trace.dbRetrievalTimeMs, color: '#7A5FC0' },
    { label: 'Writing the answer', ms: llmMs, color: '#B45309' },
    { label: 'Other', ms: Math.max(0, trace.totalLatencyMs - measured), color: '#A1A1AA' },
  ].filter((t) => t.ms > 0);
  const total = timings.reduce((sum, t) => sum + t.ms, 0) || 1;

  const details: Record<NodeId, React.ReactNode> = {
    question: (
      <ul className="flex flex-col gap-2">
        {(trace.expandedQueries ?? [trace.originalQuery]).map((q, i) => (
          <li key={i}>
            {q}
            {i > 0 && <span className="text-muted-foreground"> (added phrasing)</span>}
          </li>
        ))}
      </ul>
    ),
    embed: <p>Gemini turned the question into 768 numbers that stand for its meaning, in {duration(trace.embeddingTimeMs)}.</p>,
    vector: byVector.length ? <ChunkTable chunks={byVector} /> : <p>No passage was found by meaning.</p>,
    keyword: byKeyword.length ? (
      <ChunkTable chunks={byKeyword} />
    ) : (
      <p>No passage contains the words of the question, so this answer relies on meaning alone.</p>
    ),
    fusion: chunks.length ? <ChunkTable chunks={chunks} /> : <p>Nothing was found to rank.</p>,
    prompt: trace.promptContext ? (
      <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap font-sans leading-relaxed">{trace.promptContext}</pre>
    ) : (
      <p>The prompt was not recorded for this question.</p>
    ),
    answer: trace.tokenUsage ? (
      <p>
        About {trace.tokenUsage.promptTokens.toLocaleString()} tokens in and{' '}
        {trace.tokenUsage.completionTokens.toLocaleString()} out, written in {duration(llmMs)}.
      </p>
    ) : (
      <p>No model was called for this run.</p>
    ),
  };

  return (
    <div>
      <p className="mb-8 text-xl font-semibold tracking-tight">{trace.originalQuery}</p>

      <div className="overflow-x-auto pb-3">
        <div className="relative" style={{ width: CANVAS.width, height: CANVAS.height }}>
          <svg aria-hidden className="absolute inset-0" width={CANVAS.width} height={CANVAS.height}>
            {EDGES.map(({ from, to, step }) => (
              <motion.path
                key={`${from}-${to}`}
                d={edgePath(from, to)}
                fill="none"
                stroke={selected === from || selected === to ? 'var(--primary)' : '#D4D4D8'}
                strokeWidth={2}
                initial={reduceMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: step * 0.25, duration: 0.3, ease: 'easeOut' }}
              />
            ))}
          </svg>
          {(Object.keys(nodes) as NodeId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={selected === id}
              onClick={() => setSelected(id)}
              style={{ left: POSITION[id].x, top: POSITION[id].y, ...NODE }}
              className={`absolute flex cursor-pointer flex-col justify-center rounded-xl border px-3 text-left transition-colors ${
                selected === id
                  ? 'border-primary bg-highlight'
                  : 'border-input bg-background hover:border-foreground/40'
              }`}
            >
              <span className="text-sm font-medium">{nodes[id].label}</span>
              <span className="mt-0.5 text-base font-bold tabular-nums">{nodes[id].value}</span>
              <span className="text-xs text-muted-foreground">{nodes[id].note}</span>
            </button>
          ))}
        </div>
      </div>

      <section aria-live="polite" className="mt-6 rounded-2xl border border-border p-5 sm:p-6">
        <h3 className="mb-4 text-lg font-semibold">{nodes[selected].label}</h3>
        {details[selected]}
      </section>

      <section className="mt-10">
        <h3 className="text-lg font-semibold">Where the time went: {duration(trace.totalLatencyMs)}</h3>
        <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full">
          {timings.map((t) => (
            <div key={t.label} style={{ width: `${(t.ms / total) * 100}%`, minWidth: 3, background: t.color }} />
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {timings.map((t) => (
            <li key={t.label} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
              {t.label} <span className="font-semibold tabular-nums">{duration(t.ms)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
