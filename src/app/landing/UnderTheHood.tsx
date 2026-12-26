import { REPO_URL } from './links';
import PipelineDiagram from './PipelineDiagram';

export default function UnderTheHood() {
  return (
    <section id="under-the-hood" className="scroll-mt-16 border-t border-border px-5 py-24">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-balance sm:text-5xl">
              A RAG pipeline you can inspect
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Retrieval-augmented generation: the model answers from your files, not from memory.
            </p>
          </div>
          <a
            href={REPO_URL}
            className="font-semibold text-primary underline underline-offset-4 hover:no-underline"
          >
            Read the source on GitHub
          </a>
        </div>
        <PipelineDiagram />
      </div>
    </section>
  );
}
