import GuestButton from '@/components/common/guest-button';
import { LightLines } from '@/components/ui/light-lines';
import { invertedLink } from './links';

export default function TrySection() {
  return (
    <section className="relative overflow-hidden px-5 py-28 text-white">
      <LightLines gradientFrom="#B45309" gradientTo="#7C2D12" linesOpacity={0.12} lightsOpacity={0.8} lightColor="#FFE58A" />
      <div className="relative mx-auto w-full max-w-6xl">
        <h2 className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-balance sm:text-6xl">
          Bring the document you have been putting off.
        </h2>
        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
          <GuestButton className={invertedLink}>Upload a document</GuestButton>
          <p className="text-white/85">Free, with no sign-up. Guest files are deleted after 7 days.</p>
        </div>
      </div>
    </section>
  );
}
