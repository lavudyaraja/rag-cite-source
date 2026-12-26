'use client';

import { Download } from 'lucide-react';
import { chatToBlocks, exportPdf, exportWord } from '@/lib/client/export';
import type { ChatMessage } from '@/types/rag';

export default function ExportMenu({ title, messages, className }: { title: string; messages: ChatMessage[]; className: string }) {
  return (
    <label className={`relative ${className}`}>
      <Download className="h-4 w-4" aria-hidden />
      <span className="sr-only @3xl:not-sr-only">Export</span>
      <select
        aria-label="Export this chat"
        value=""
        onChange={(e) => {
          if (e.target.value === 'word') void exportWord(title, chatToBlocks(messages));
          if (e.target.value === 'pdf') exportPdf(title, chatToBlocks(messages));
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="" disabled>
          Export as
        </option>
        <option value="word">Word</option>
        <option value="pdf">PDF</option>
      </select>
    </label>
  );
}
