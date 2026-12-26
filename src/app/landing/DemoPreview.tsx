'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { BorderBeam } from '@/components/ui/border-beam';
import { SAMPLE } from '@/lib/documents/sample-document';
import AskYourOwn from './AskYourOwn';
import { DEMO } from './demo-data';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Real answers the app gave about its sample PDF, replayed next to the page they cite.
 * The tilt on scroll and the word reveal follow Aceternity UI's Container Scroll and
 * Text Generate Effect.
 */
export default function DemoPreview() {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const citeRef = useRef<HTMLButtonElement>(null);
  const markRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [cited, setCited] = useState(false);
  const [path, setPath] = useState<string | null>(null);

  const { scrollYProgress } = useScroll({ target: frameRef, offset: ['start 95%', 'start 45%'] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [14, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1]);

  const item = DEMO[active];
  const answerWords = item.answer.split(' ');
  const revealSeconds = reduceMotion ? 0 : answerWords.length * 0.035;

  // The citation opens itself once the answer has been "written".
  useEffect(() => {
    const timer = setTimeout(() => setCited(true), revealSeconds * 1000 + 500);
    return () => clearTimeout(timer);
  }, [active, revealSeconds]);

  // Draw the line from the citation to the sentence, on layouts that show them side by side.
  useLayoutEffect(() => {
    const draw = () => {
      const frame = frameRef.current;
      const from = citeRef.current;
      const to = markRef.current;
      if (!cited || !frame || !from || !to || !window.matchMedia('(min-width: 768px)').matches) {
        setPath(null);
        return;
      }
      // Offsets, not client rects: the frame may still be tilted by the scroll effect.
      const at = (el: HTMLElement) => {
        let x = 0;
        let y = 0;
        for (let n: HTMLElement | null = el; n && n !== frame; n = n.offsetParent as HTMLElement | null) {
          x += n.offsetLeft;
          y += n.offsetTop;
        }
        return { x, y };
      };
      const a = at(from);
      const b = at(to);
      const x1 = a.x + from.offsetWidth + 4;
      const y1 = a.y + from.offsetHeight / 2;
      // A sentence that starts mid-line is met at its second line, so the connector
      // ends in the page margin and never crosses the text.
      const margin = at(to.parentElement!).x;
      const startsMidLine = b.x > margin + 4;
      const x2 = margin - 8;
      const y2 = b.y + 14 + (startsMidLine ? 28 : 0);
      // Stay level under the answer text, then climb inside the gap between the columns.
      const gap = 70;
      setPath(
        `M ${x1} ${y1} H ${Math.max(x1, x2 - gap)} C ${x2 - gap / 2} ${y1}, ${x2 - gap / 2} ${y2}, ${x2} ${y2}`
      );
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [cited, active]);

  const choose = (index: number) => {
    if (index === active) return;
    setCited(false);
    setActive(index);
  };

  return (
    <div className="pointer-events-auto mt-14 [perspective:1400px]">
      <motion.div
        ref={frameRef}
        style={reduceMotion ? undefined : { rotateX, scale, transformOrigin: '50% 0%' }}
        className="relative overflow-hidden rounded-2xl border border-border bg-background shadow-[0_30px_80px_-30px_rgba(24,24,27,0.28)]"
      >
        <div className="grid md:grid-cols-2">
          <div className="flex flex-col p-5 sm:p-8">
            <p className="text-sm font-semibold text-muted-foreground">Pick a question</p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {DEMO.map((d, i) => (
                <button
                  key={d.question}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => choose(i)}
                  className={`relative min-h-11 cursor-pointer rounded-xl px-4 py-2.5 text-left font-medium transition-colors ${
                    i === active ? 'text-background' : 'text-foreground hover:bg-secondary'
                  }`}
                >
                  {i === active && (
                    <motion.span
                      layoutId="demo-question"
                      transition={{ duration: 0.35, ease: EASE }}
                      className="absolute inset-0 rounded-xl bg-foreground"
                    />
                  )}
                  <span className="relative">{d.question}</span>
                </button>
              ))}
            </div>

            <p key={active} className="my-8 min-h-32 text-lg leading-8" aria-live="polite">
              {answerWords.map((word, i) => (
                <motion.span
                  key={i}
                  initial={reduceMotion ? false : { opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  transition={{ delay: i * 0.035, duration: 0.25 }}
                >
                  {word}{' '}
                </motion.span>
              ))}
              <motion.span
                className="inline-block"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: revealSeconds, duration: 0.3, ease: EASE }}
              >
                <button
                  ref={citeRef}
                  type="button"
                  onClick={() => {
                    setCited(false);
                    requestAnimationFrame(() => setCited(true));
                  }}
                  className="cursor-pointer rounded-md bg-highlight px-2 text-sm font-bold leading-6"
                >
                  Page {item.page}
                </button>
              </motion.span>
            </p>

            <AskYourOwn />
          </div>

          <div className="border-t border-border bg-secondary p-5 sm:p-8 md:border-l md:border-t-0">
            <motion.article
              key={item.page}
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="relative h-full rounded-md bg-background p-6 shadow-[0_1px_3px_rgba(24,24,27,0.12)] sm:p-8"
            >
              <h2 className="text-lg font-bold">{item.heading}</h2>
              {item.paragraphs.map((text, i) => {
                const at = text.indexOf(item.sentence);
                return (
                  <p key={i} className="mt-4 text-[15px] leading-7 text-foreground/85">
                    {at < 0 ? (
                      text
                    ) : (
                      <>
                        {text.slice(0, at)}
                        <mark
                          ref={markRef}
                          key={String(cited)}
                          className={cited ? 'highlight-sweep [animation-delay:450ms]' : 'bg-transparent text-inherit'}
                        >
                          {item.sentence}
                        </mark>
                        {text.slice(at + item.sentence.length)}
                      </>
                    )}
                  </p>
                );
              })}
              <p className="mt-6 text-sm text-muted-foreground">
                {SAMPLE.filename}, page {item.page} of 4
              </p>
            </motion.article>
          </div>
        </div>

        <BorderBeam size={260} duration={9} borderWidth={2} />
        {path && (
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
            <motion.path
              key={path + active}
              d={path}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2}
              strokeLinecap="round"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            />
          </svg>
        )}
      </motion.div>
    </div>
  );
}
