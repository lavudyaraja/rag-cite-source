'use client';

import { useState } from 'react';

/* For developers and recruiters. Keep every line true to the code it describes. */
const STEPS = {
  file: { label: 'Your file', sub: '6 formats', title: 'Your file', desc: 'PDF, DOCX, TXT, Markdown, CSV or JSON. The original is kept, so a citation can open the real page.' },
  parse: { label: 'Parse', sub: 'Text, tables, images', title: 'Parse', desc: 'Text is read page by page. Repeated headers and footers are separated, tables become Markdown, and Gemini describes images.' },
  chunk: { label: 'Chunk', sub: 'Parent and child', title: 'Chunk', desc: 'Text splits at headings and paragraphs. Small chunks make search precise, and each keeps its full section for the answer.' },
  embed: { label: 'Embed', sub: '768 dimensions', title: 'Embed', desc: 'gemini-embedding-2 turns every chunk into 768 numbers that stand for its meaning.' },
  database: { label: 'Neon Postgres', sub: 'pgvector embeddings and full-text index', title: 'Neon Postgres', desc: 'One database holds the vectors, the full-text index, accounts and chats. Every search is limited to files the user may read.' },
  question: { label: 'Question', sub: 'Any language', title: 'Question', desc: 'The question goes down two paths at once: one that understands meaning, and one that looks for exact words.' },
  embedQuestion: { label: 'Embed', sub: 'Same model', title: 'Embed the question', desc: 'The question becomes 768 numbers too, so it can be compared with every chunk.' },
  vector: { label: 'Vector search', sub: 'By meaning', title: 'Vector search', desc: 'Exact cosine ranking finds passages that mean the same thing, even in different words.' },
  keyword: { label: 'Keyword search', sub: 'By exact words', title: 'Keyword search', desc: 'Postgres full-text search catches names, codes and numbers that meaning alone can miss.' },
  fusion: { label: 'Rank fusion', sub: 'RRF, top 5', title: 'Reciprocal Rank Fusion', desc: 'Each passage scores 1 / (60 + rank) in both lists. Passages that both searches like rise to the top, and the best 5 go on.' },
  generate: { label: 'Generate', sub: 'Gemini, streaming', title: 'Generate', desc: 'Gemini writes the answer from those 5 passages only. If one model is down, the next takes over.' },
  answer: { label: 'Cited answer', sub: 'Page and sentence', title: 'Cited answer', desc: 'Each claim links to its page, with the supporting sentence highlighted. The developer tools show every step behind it.' },
} as const;

type StepId = keyof typeof STEPS;

const W = 150;
const H = 76;
const col = (n: number) => n * 200;
const BOXES: Record<StepId, { x: number; y: number; w?: number; h?: number }> = {
  file: { x: col(0), y: 30 },
  parse: { x: col(1), y: 30 },
  chunk: { x: col(2), y: 30 },
  embed: { x: col(3), y: 30 },
  database: { x: col(2), y: 146, w: 350, h: 70 },
  question: { x: col(0), y: 334 },
  embedQuestion: { x: col(1), y: 282 },
  vector: { x: col(2), y: 282 },
  keyword: { x: col(2), y: 386 },
  fusion: { x: col(3), y: 334 },
  generate: { x: col(4), y: 334 },
  answer: { x: col(5), y: 334 },
};

const EDGES: { d: string; ends: StepId[] }[] = [
  { d: 'M150 68 H200', ends: ['file', 'parse'] },
  { d: 'M350 68 H400', ends: ['parse', 'chunk'] },
  { d: 'M550 68 H600', ends: ['chunk', 'embed'] },
  { d: 'M675 106 V146', ends: ['embed', 'database'] },
  { d: 'M475 216 V264', ends: ['database', 'vector', 'keyword'] },
  { d: 'M150 372 C178 372 172 320 200 320', ends: ['question', 'embedQuestion'] },
  { d: 'M150 372 C178 372 172 424 200 424 H400', ends: ['question', 'keyword'] },
  { d: 'M350 320 H400', ends: ['embedQuestion', 'vector'] },
  { d: 'M550 320 C580 320 570 372 600 372', ends: ['vector', 'fusion'] },
  { d: 'M550 424 C580 424 570 372 600 372', ends: ['keyword', 'fusion'] },
  { d: 'M750 372 H800', ends: ['fusion', 'generate'] },
  { d: 'M950 372 H1000', ends: ['generate', 'answer'] },
];

const LANES: { title: string; steps: StepId[] }[] = [
  { title: 'When you upload', steps: ['file', 'parse', 'chunk', 'embed', 'database'] },
  { title: 'When you ask', steps: ['question', 'embedQuestion', 'vector', 'keyword', 'fusion', 'generate', 'answer'] },
];

export default function PipelineDiagram() {
  const [active, setActive] = useState<StepId>('fusion');
  const step = STEPS[active];

  return (
    <>
      {/* Wide screens: the diagram, with details in its empty top-right corner. */}
      <div className="relative mt-14 hidden lg:block">
        <svg viewBox="-2 0 1156 484" className="w-full" role="group" aria-label="How a file and a question become a cited answer">
          <text x={0} y={16} className="fill-muted-foreground text-[15px] font-semibold">When you upload</text>
          <text x={0} y={262} className="fill-muted-foreground text-[15px] font-semibold">When you ask</text>
          <rect x={382} y={264} width={186} height={216} rx={18} fill="none" stroke="var(--input)" strokeDasharray="5 5" />

          {EDGES.map(({ d, ends }, i) => (
            <g key={d} fill="none" strokeLinecap="round">
              <path d={d} strokeWidth={2} stroke={ends.includes(active) ? 'var(--primary)' : '#D4D4D8'} />
              <path d={d} pathLength={100} strokeWidth={4} stroke="#F59E0B" className="pipeline-pulse" style={{ animationDelay: `${(i % 6) * 0.35}s` }} />
            </g>
          ))}

          {(Object.keys(BOXES) as StepId[]).map((id) => {
            const { x, y, w = W, h = H } = BOXES[id];
            const on = active === id;
            return (
              <g
                key={id}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={STEPS[id].title}
                onClick={() => setActive(id)}
                onMouseEnter={() => setActive(id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActive(id);
                  }
                }}
                className="group cursor-pointer outline-none"
              >
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={14}
                  strokeWidth={on ? 2 : 1.5}
                  className={`transition-colors group-focus-visible:stroke-primary ${
                    on ? 'fill-highlight stroke-primary' : id === 'database' ? 'fill-accent stroke-input' : 'fill-background stroke-input'
                  }`}
                />
                <text x={x + w / 2} y={y + h / 2 - 3} textAnchor="middle" className="fill-foreground text-[16px] font-semibold">
                  {STEPS[id].label}
                </text>
                <text x={x + w / 2} y={y + h / 2 + 18} textAnchor="middle" className="fill-muted-foreground text-[13px]">
                  {STEPS[id].sub}
                </text>
              </g>
            );
          })}
        </svg>
        <div aria-live="polite" className="absolute right-0 top-0 w-[30%]">
          <h3 className="text-xl font-semibold tracking-tight">{step.title}</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">{step.desc}</p>
        </div>
      </div>

      {/* Narrow screens: the same two flows, read top to bottom. */}
      <div className="mt-12 grid gap-12 sm:grid-cols-2 lg:hidden">
        {LANES.map((lane) => (
          <div key={lane.title}>
            <h3 className="font-semibold text-muted-foreground">{lane.title}</h3>
            <ol className="mt-5 border-l-2 border-input">
              {lane.steps.map((id) => (
                <li key={id} className="relative pb-7 pl-6 last:pb-0">
                  <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-primary" />
                  <h4 className="font-semibold">{STEPS[id].title}</h4>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{STEPS[id].desc}</p>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}
