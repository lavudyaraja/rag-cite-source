'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { GlowingEffect } from '@/components/ui/glowing-effect';

/* Every sample below is output the app produced, not invented copy. Record new ones from the app. */
const ANSWERS = [
  {
    language: 'English',
    lang: 'en',
    question: 'How do CAM plants save water?',
    answer:
      'CAM plants save water by opening their stomata at night and storing carbon dioxide as an acid until daylight.',
  },
  {
    language: 'తెలుగు',
    lang: 'te',
    question: 'CAM మొక్కలు నీటిని ఎలా ఆదా చేస్తాయి?',
    answer:
      'CAM మొక్కలు రాత్రి సమయంలో తమ రంధ్రాలను (stomata) తెరుచుకుని, కార్బన్ డైఆక్సైడ్‌ను పగటి వరకు ఒక ఆమ్లంలా నిల్వ చేయడం ద్వారా నీటిని ఆదా చేస్తాయి.',
  },
  {
    language: 'हिन्दी',
    lang: 'hi',
    question: 'CAM पौधे पानी कैसे बचाते हैं?',
    answer:
      'CAM पौधे रात में अपने स्टोमाटा (stomata) खोलते हैं और कार्बन डाइऑक्साइड को दिन के उजाले तक एक एसिड के रूप में संग्रहित करते हैं।',
  },
];

const CARD = {
  front: 'Where does the oxygen released by plants come from?',
  back: 'The oxygen that plants release comes from water, not from carbon dioxide.',
  page: 1,
};

const EXTRACTED = [
  { value: '680 nm', context: 'Wavelength P680 absorbs best', page: 2 },
  { value: '18 ATP', context: 'Cost of one glucose', page: 3 },
  { value: '12 NADPH', context: 'Cost of one glucose', page: 3 },
];

const COMPARED = {
  topic: 'Where it happens in the cell',
  a: { file: 'photosynthesis-notes.pdf', text: 'In plant cells, photosynthesis happens inside chloroplasts.' },
  b: { file: 'respiration.txt', text: 'It happens in mitochondria.' },
};

const MORE = [
  {
    name: 'Never a blank page',
    desc: 'Each document suggests what to ask, and each answer suggests what to ask next.',
  },
  {
    name: 'Your whole library at once',
    desc: 'Search every file together, or group them into collections by subject.',
  },
  {
    name: 'Private to you',
    desc: 'Only your account can open the files and chats you add. Delete them whenever you like.',
  },
];

const PageBadge = ({ page }: { page: number }) => (
  <span className="whitespace-nowrap rounded-md bg-highlight px-1.5 text-xs font-bold leading-5">p. {page}</span>
);

function Feature({
  title,
  desc,
  className,
  children,
}: {
  title: string;
  desc: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <article className={`relative flex flex-col rounded-3xl border border-border p-6 sm:p-8 ${className}`}>
      <GlowingEffect disabled={false} spread={40} proximity={64} inactiveZone={0.01} borderWidth={3} />
      <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">{desc}</p>
      <div className="mt-7 flex flex-1 flex-col justify-end">{children}</div>
    </article>
  );
}

function LanguageDemo() {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(1);
  const item = ANSWERS[index];

  return (
    <div className="rounded-2xl bg-secondary p-5">
      <div className="flex gap-1">
        {ANSWERS.map((a, i) => (
          <button
            key={a.lang}
            type="button"
            lang={a.lang}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className="relative h-10 cursor-pointer rounded-lg px-4 text-sm font-semibold"
          >
            {i === index && (
              <motion.span
                layoutId="feature-language"
                transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded-lg bg-background shadow-sm"
              />
            )}
            <span className="relative">{a.language}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 min-h-44 sm:min-h-36" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={item.lang}
            lang={item.lang}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <p className="font-semibold">{item.question}</p>
            <p className="mt-2 leading-relaxed">
              {item.answer} <PageBadge page={4} />
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function FlashcardDemo() {
  const [flipped, setFlipped] = useState(false);
  const face =
    'col-start-1 row-start-1 flex flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center [backface-visibility:hidden]';

  return (
    <button
      type="button"
      onClick={() => setFlipped((v) => !v)}
      aria-label={flipped ? 'Show the question' : 'Show the answer'}
      className="w-full cursor-pointer [perspective:1000px]"
    >
      <span
        className={`grid min-h-56 transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${
          flipped ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        <span aria-hidden={flipped} className={`${face} bg-foreground text-background`}>
          <span className="text-xl font-semibold leading-snug text-balance">{CARD.front}</span>
          <span className="text-sm opacity-70">Click to flip</span>
        </span>
        <span aria-hidden={!flipped} className={`${face} bg-highlight [transform:rotateY(180deg)]`}>
          <span className="text-lg font-medium leading-relaxed text-balance">{CARD.back}</span>
          <span className="text-sm font-semibold">Page {CARD.page}</span>
        </span>
      </span>
    </button>
  );
}

export default function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-16 border-t border-border px-5 py-24">
      <div className="mx-auto w-full max-w-6xl">
        <h2 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-balance sm:text-5xl">
          Built for reading less and trusting more
        </h2>

        <div className="mt-14 grid gap-4 lg:grid-cols-12">
          <Feature
            className="lg:col-span-7"
            title="Ask in your language"
            desc="The document can be in English. The question, and the answer, don't have to be."
          >
            <LanguageDemo />
          </Feature>

          <Feature
            className="lg:col-span-5"
            title="Study from any file"
            desc="Turn a chapter into flashcards, a quiz or exam notes."
          >
            <FlashcardDemo />
          </Feature>

          <Feature
            className="lg:col-span-5"
            title="Pull out the facts"
            desc="Name what you need and download it as a spreadsheet."
          >
            <ul className="divide-y divide-border rounded-2xl border border-border">
              {EXTRACTED.map((row) => (
                <li key={row.value} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{row.value}</span>
                    <span className="block text-sm text-muted-foreground">{row.context}</span>
                  </span>
                  <PageBadge page={row.page} />
                </li>
              ))}
            </ul>
          </Feature>

          <Feature
            className="lg:col-span-7"
            title="See where two documents differ"
            desc="Compare them topic by topic, with a page for every statement."
          >
            <div className="rounded-2xl border border-border">
              <p className="border-b border-border px-5 py-3 font-semibold">{COMPARED.topic}</p>
              <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {[COMPARED.a, COMPARED.b].map((side) => (
                  <div key={side.file} className="p-5">
                    <p className="truncate text-sm text-muted-foreground">{side.file}</p>
                    <p className="mt-2 leading-relaxed">
                      {side.text} <PageBadge page={1} />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Feature>
        </div>

        <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-3">
          {MORE.map((item) => (
            <div key={item.name}>
              <dt className="text-lg font-semibold">{item.name}</dt>
              <dd className="mt-1.5 leading-relaxed text-muted-foreground">{item.desc}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
