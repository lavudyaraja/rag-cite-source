import { Upload } from 'lucide-react';
import GuestButton from '@/components/common/guest-button';
import { BackgroundRippleEffect } from '@/components/ui/background-ripple-effect';
import DemoPreview from './DemoPreview';
import { primaryLink, secondaryLink } from './links';

export default function HeroSection() {
  return (
    <section className="relative px-5 pb-24 pt-14 sm:pt-20">
      <div className="absolute inset-x-0 top-0 isolate h-[560px] overflow-hidden">
        <BackgroundRippleEffect rows={10} cols={34} />
      </div>
      {/* Lets the pointer reach the grid between the controls. */}
      <div className="pointer-events-none relative mx-auto w-full max-w-6xl [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <h1 className="max-w-4xl text-[clamp(2.6rem,7vw,5.25rem)] font-bold leading-[1.02] tracking-[-0.045em] text-balance">
          Turn your documents into <span className="highlight-sweep highlight-sweep-title">answers.</span>
        </h1>
        <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-lg text-lg leading-relaxed text-muted-foreground">
            Ask a question and get a clear answer. Then click the source to see the exact sentence it
            came from.
          </p>
          <div className="flex flex-wrap gap-3">
            <GuestButton sample className={primaryLink}>
              Try it on a sample PDF
            </GuestButton>
            <GuestButton className={secondaryLink}>
              <Upload className="h-4 w-4" aria-hidden />
              Upload a document
            </GuestButton>
          </div>
        </div>
        <DemoPreview />
      </div>
    </section>
  );
}
