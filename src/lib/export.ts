import type { ChatMessage } from '@/types/rag';
import type { Section } from '@/types/tools';

export interface ExportBlock {
  kind: 'heading' | 'paragraph' | 'bullet';
  text: string;
}

/** Turns chat messages into blocks, with each citation written out as a file and page. */
export function chatToBlocks(messages: ChatMessage[]): ExportBlock[] {
  return messages.flatMap((message): ExportBlock[] => {
    if (message.role === 'user') return [{ kind: 'heading', text: message.text }];
    const cite = (n: string) => {
      const source = message.sources?.[Number(n) - 1];
      return source ? `${source.filename}, p. ${source.pageNumber}` : '';
    };
    return message.text
      .replace(/\[Source \d+(?:\s*,\s*(?:Source )?\d+)*\]/g, (group) => {
        const cited = [...new Set((group.match(/\d+/g) ?? []).map(cite).filter(Boolean))];
        return cited.length > 0 ? `(${cited.join('; ')})` : '';
      })
      .replace(/\*\*|^#{1,6} +/gm, '')
      .split('\n')
      .filter((line) => line.trim())
      .map(
        (line): ExportBlock =>
          /^\s*[*•-] /.test(line)
            ? { kind: 'bullet', text: line.replace(/^\s*[*•-] /, '') }
            : { kind: 'paragraph', text: line }
      );
  });
}

export const sectionsToBlocks = (sections: Section[]): ExportBlock[] =>
  sections.flatMap((section): ExportBlock[] => [
    { kind: 'heading', text: section.heading },
    ...section.points.map((p): ExportBlock => ({
      kind: 'bullet',
      text: p.page ? `${p.text} (p. ${p.page})` : p.text,
    })),
  ]);

function download(blob: Blob, name: string, extension: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'export'}.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportWord(title: string, blocks: ExportBlock[]): Promise<void> {
  const { Document, HeadingLevel, Packer, Paragraph } = await import('docx');
  const file = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
          ...blocks.map((block) =>
            block.kind === 'heading'
              ? new Paragraph({ text: block.text, heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 } })
              : new Paragraph({
                  text: block.text,
                  spacing: { after: 120 },
                  ...(block.kind === 'bullet' ? { bullet: { level: 0 } } : {}),
                })
          ),
        ],
      },
    ],
  });
  download(await Packer.toBlob(file), title, 'docx');
}

/** Opens the print dialog. "Save as PDF" there keeps every script, such as Telugu, intact. */
export function exportPdf(title: string, blocks: ExportBlock[]): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent =
    'body{font:12pt/1.6 system-ui,sans-serif;color:#18181b}h1{font-size:20pt;line-height:1.2}h2{font-size:14pt;margin:18pt 0 6pt;break-after:avoid}p{margin:0 0 8pt}.bullet{padding-left:14pt;text-indent:-10pt}';
  doc.head.append(style);
  const add = (tag: string, text: string, className = '') => {
    const el = doc.createElement(tag);
    el.textContent = text; // never HTML: this text comes from a model and user files
    el.className = className;
    doc.body.append(el);
  };
  add('h1', title);
  for (const { kind, text } of blocks) {
    if (kind === 'heading') add('h2', text);
    else add('p', kind === 'bullet' ? `• ${text}` : text, kind);
  }
  frame.contentWindow!.addEventListener('afterprint', () => frame.remove());
  frame.contentWindow!.print();
}

export function exportCsv(title: string, rows: string[][]): void {
  const cell = (value: string) => {
    // A leading = + - @ would run as a formula in Excel.
    const safe = /^[=+\-@\t]/.test(value) && Number.isNaN(Number(value)) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  download(new Blob(['\ufeff', csv], { type: 'text/csv' }), title, 'csv');
}
