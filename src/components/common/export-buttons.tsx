'use client';

import { Download } from 'lucide-react';
import { exportPdf, exportWord, type ExportBlock } from '@/lib/client/export';
import { plainButton } from '@/components/layout/page-frame';

export default function ExportButtons({ title, blocks }: { title: string; blocks: () => ExportBlock[] }) {
  return (
    <>
      <button type="button" className={plainButton} onClick={() => void exportWord(title, blocks())}>
        <Download className="h-4 w-4" aria-hidden />
        Word
      </button>
      <button type="button" className={plainButton} onClick={() => exportPdf(title, blocks())}>
        <Download className="h-4 w-4" aria-hidden />
        PDF
      </button>
    </>
  );
}
