'use client';

import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import PageRef from '@/components/common/page-ref';
import { plainButton, primaryButton } from '@/components/layout/page-frame';
import type { Document } from '@/types/rag';
import type { Flashcard, Point, QuizQuestion, Section } from '@/types/tools';

export function PointText({ point, doc }: { point: Point; doc: Document }) {
  return (
    <>
      {point.text}
      <PageRef documentId={doc.id} filename={doc.filename} page={point.page} />
    </>
  );
}

export function SectionList({ sections, doc }: { sections: Section[]; doc: Document }) {
  return (
    <div className="flex max-w-3xl flex-col gap-9">
      {sections.map((section) => (
        <section key={section.heading}>
          <h3 className="text-xl font-semibold tracking-tight">{section.heading}</h3>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed marker:text-primary">
            {section.points.map((point) => (
              <li key={point.text}>
                <PointText point={point} doc={doc} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function Flashcards({ cards, doc }: { cards: Flashcard[]; doc: Document }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const go = (step: number) => {
    setFlipped(false);
    setIndex((i) => (i + step + cards.length) % cards.length);
  };
  const face =
    'col-start-1 row-start-1 flex flex-col items-center justify-center gap-4 rounded-2xl border border-border p-8 text-center [backface-visibility:hidden]';

  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        aria-label={flipped ? 'Show the question' : 'Show the answer'}
        className="block w-full cursor-pointer [perspective:1200px]"
      >
        <span
          key={index}
          className={`grid min-h-72 transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${
            flipped ? '[transform:rotateY(180deg)]' : ''
          }`}
        >
          <span aria-hidden={flipped} className={`${face} bg-background`}>
            <span className="text-2xl font-semibold leading-snug tracking-tight text-balance">{card.front}</span>
            <span className="text-sm text-muted-foreground">Click to see the answer</span>
          </span>
          <span aria-hidden={!flipped} className={`${face} bg-highlight [transform:rotateY(180deg)]`}>
            <span className="text-xl leading-relaxed text-pretty">{card.back}</span>
          </span>
        </span>
      </button>
      <div className="mt-5 flex items-center justify-between">
        <button type="button" onClick={() => go(-1)} className={plainButton}>
          <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
        </button>
        <p className="text-sm tabular-nums text-muted-foreground">
          {index + 1} of {cards.length}
          <PageRef documentId={doc.id} filename={doc.filename} page={card.page} />
        </p>
        <button type="button" onClick={() => go(1)} className={plainButton}>
          Next <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function Quiz({ questions, doc }: { questions: QuizQuestion[]; doc: Document }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const answered = Object.keys(picked).length;
  const score = questions.filter((q, i) => picked[i] === q.answer).length;

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      {questions.map((q, i) => {
        const choice = picked[i];
        const done = choice !== undefined;
        return (
          <fieldset key={i}>
            <legend className="text-lg font-semibold">
              {i + 1}. {q.question}
            </legend>
            <div className="mt-4 flex flex-col gap-2">
              {q.options.map((option, n) => {
                const correct = done && n === q.answer;
                const wrong = done && n === choice && n !== q.answer;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={done}
                    onClick={() => setPicked((all) => ({ ...all, [i]: n }))}
                    className={`flex min-h-11 items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors ${
                      correct
                        ? 'border-success bg-success/8 font-semibold'
                        : wrong
                          ? 'border-destructive bg-destructive/8'
                          : 'border-input enabled:cursor-pointer enabled:hover:bg-secondary'
                    }`}
                  >
                    {option}
                    {correct && <Check className="h-4 w-4 shrink-0 text-success" aria-label="Correct answer" />}
                    {wrong && <X className="h-4 w-4 shrink-0 text-destructive" aria-label="Your answer" />}
                  </button>
                );
              })}
            </div>
            {done && (
              <p className="mt-3 leading-relaxed text-muted-foreground">
                <PointText point={{ text: q.explanation, page: q.page }} doc={doc} />
              </p>
            )}
          </fieldset>
        );
      })}
      {answered === questions.length && (
        <div role="status" className="flex flex-wrap items-center gap-5 rounded-2xl bg-highlight p-6">
          <p className="text-2xl font-bold tracking-tight">
            {score} of {questions.length} correct
          </p>
          <button type="button" onClick={() => setPicked({})} className={primaryButton}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

/** Centre on the left, branches to the right, joined by lines drawn with borders. */
export function MindMap({ center, branches, doc }: { center: string; branches: Section[]; doc: Document }) {
  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-[720px] items-center">
        <div className="w-44 shrink-0 rounded-2xl bg-primary px-5 py-6 text-center text-lg font-bold leading-snug text-primary-foreground">
          {center}
        </div>
        <span className="h-0.5 w-8 shrink-0 bg-input" />
        <ul className="flex-1">
          {branches.map((branch) => (
            <li
              key={branch.heading}
              className="relative flex items-center py-3 pl-8 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-input first:before:top-1/2 last:before:bottom-1/2 after:absolute after:left-0 after:top-1/2 after:h-0.5 after:w-8 after:bg-input"
            >
              <div className="w-48 shrink-0 rounded-xl bg-highlight px-4 py-3 font-semibold leading-snug">
                {branch.heading}
              </div>
              <span className="h-0.5 w-6 shrink-0 bg-input" />
              <ul className="flex flex-1 flex-col gap-1.5 border-l-2 border-input py-1 pl-4">
                {branch.points.map((point) => (
                  <li key={point.text} className="leading-relaxed">
                    <PointText point={point} doc={doc} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
