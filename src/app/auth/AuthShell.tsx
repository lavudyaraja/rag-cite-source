import BrandMark from '@/components/layout/brand-mark';

export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-16 items-center border-b border-border px-5 sm:px-8">
        <BrandMark />
      </header>
      <main className="flex flex-1 justify-center px-5 py-12 sm:py-20">
        <div className="w-full max-w-[400px]">
          <h1 className="text-3xl font-bold tracking-[-0.03em]">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
