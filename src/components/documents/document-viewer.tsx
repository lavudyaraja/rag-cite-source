'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table as UITable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { RefreshCw, FileText, Info, Maximize2, PanelRightClose, Table, Image } from 'lucide-react';
import {
  extractTableFromChunkContent,
  parseMarkdownTable,
  segmentTextWithTables,
  tableToMarkdown,
  type TableData,
} from '@/lib/documents/table-extraction';
import { findSupportingSentence } from '@/lib/rag/citation-match';
import type { ActiveCitation } from '@/types/rag';
import { repairPdfText } from '@/lib/documents/pdf-text-repair';

interface DocumentViewerProps {
  documentId: string;
  filename: string;
  /** The clicked citation: its page is opened and the supporting sentence is marked. */
  citation: ActiveCitation | null;
  onClose?: () => void;
}

interface ChunkData {
  chunk_index: number;
  page_number: number;
  content: string;
  metadata?: {
    header?: string | null;
    footer?: string | null;
    isLayoutAware?: boolean;
    contentType?: 'text' | 'table' | 'image_caption';
    tableMarkdown?: string;
    tableJson?: string;
    sectionTitle?: string;
    imageIndex?: number;
  };
}

interface PageContentBlock {
  chunkIndex?: number;
  content: string;
  contentType?: 'text' | 'table' | 'image_caption';
  tableMarkdown?: string;
  tableJson?: string;
  tableRows?: TableData;
  sectionTitle?: string;
  imagePage?: number;
  imageIndex?: number;
}

function normalizeMetadata(raw: unknown): ChunkData['metadata'] | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ChunkData['metadata'];
    } catch {
      return undefined;
    }
  }
  return raw as ChunkData['metadata'];
}

function resolveBlocksFromChunk(chunk: ChunkData): PageContentBlock[] {
  const meta = normalizeMetadata(chunk.metadata);
  let contentType = meta?.contentType;
  let tableMarkdown = meta?.tableMarkdown;
  let tableJson = meta?.tableJson;

  if (contentType === 'image_caption') {
    return [{
      content: chunk.content,
      contentType,
      tableMarkdown,
      tableJson,
      sectionTitle: meta?.sectionTitle,
      imagePage: chunk.page_number,
      imageIndex: meta?.imageIndex ?? 0,
    }];
  }

  if (!tableMarkdown && /\[(Structured Table|Table)\b/i.test(chunk.content)) {
    const extracted = extractTableFromChunkContent(chunk.content);
    if (extracted) {
      contentType = 'table';
      tableMarkdown = extracted.markdown;
      tableJson = extracted.json ?? tableJson;
    }
  }

  if (contentType === 'table' && tableMarkdown) {
    return [{ content: chunk.content, contentType: 'table', tableMarkdown, tableJson }];
  }

  const segments = segmentTextWithTables(chunk.content);
  if (segments.length === 1 && segments[0].kind === 'text') {
    return [{
      content: segments[0].text,
      contentType: contentType ?? 'text',
      sectionTitle: meta?.sectionTitle,
    }];
  }

  return segments.map((segment) => {
    if (segment.kind === 'table') {
      return {
        content: chunk.content,
        contentType: 'table' as const,
        tableMarkdown: tableToMarkdown(segment.table),
        tableRows: segment.table,
        sectionTitle: meta?.sectionTitle,
      };
    }
    return {
      content: segment.text,
      contentType: 'text' as const,
      sectionTitle: meta?.sectionTitle,
    };
  });
}

function tableRowsFromBlock(markdown: string, tableJson?: string): TableData | null {
  if (tableJson) {
    try {
      const data = JSON.parse(tableJson) as Record<string, string>[];
      if (Array.isArray(data) && data.length > 0) {
        const headers = Object.keys(data[0]);
        return [
          headers,
          ...data.map((row) => headers.map((h) => String(row[h] ?? ''))),
        ];
      }
    } catch {
      /* fall through to markdown */
    }
  }
  return parseMarkdownTable(markdown);
}

function StructuredTableView({
  markdown,
  tableJson,
  rows: rowsProp,
}: {
  markdown?: string;
  tableJson?: string;
  rows?: TableData;
}) {
  const rows = useMemo(
    () => rowsProp ?? tableRowsFromBlock(markdown ?? '', tableJson),
    [rowsProp, markdown, tableJson]
  );

  if (!rows || rows.length === 0) {
    return (
      <pre className="select-text overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-foreground/85">
        {markdown}
      </pre>
    );
  }

  const [header, ...body] = rows;

  return (
    <div className="overflow-x-auto rounded-md border border-border/40 bg-background/60">
      <UITable>
        <TableHeader>
          <TableRow>
            {header.map((cell, i) => (
              <TableHead key={i} className="whitespace-nowrap text-[11px]">
                {cell}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {body.map((row, rowIdx) => (
            <TableRow key={rowIdx}>
              {header.map((_, colIdx) => (
                <TableCell key={colIdx} className="text-[11px]">
                  {row[colIdx] ?? ''}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </UITable>
    </div>
  );
}

function TableBlock({
  label = 'Structured Table',
  markdown,
  tableJson,
  rows,
}: {
  label?: string;
  markdown?: string;
  tableJson?: string;
  rows?: TableData;
}) {
  return (
    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
        <Table className="h-3 w-3" />
        {label}
      </div>
      <StructuredTableView markdown={markdown} tableJson={tableJson} rows={rows} />
    </div>
  );
}

function SectionHeading({ title }: { title: string }) {
  const isCaption = /^(Table|Figure|Section)\s+\d+/i.test(title);
  return (
    <h4
      className={`select-text font-semibold leading-snug text-foreground ${
        isCaption ? 'text-[13px] text-primary' : 'text-sm '
      }`}
    >
      {title}
    </h4>
  );
}

function PageFigureGallery({ docId, pageNo }: { docId: string; pageNo: number }) {
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/documents/image?id=${docId}&page=${pageNo}&list=1`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data.success) return;
        setImageUrls((data.images || []).map((img: { url: string }) => img.url));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [docId, pageNo]);

  if (imageUrls.length === 0) return null;

  return (
    <div className="mt-4 space-y-3 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700">
        <Image className="h-3 w-3" />
        Figures from PDF · Page {pageNo}
      </div>
      <div className="grid gap-3">
        {imageUrls.map((url, i) => (
          <img
            key={url}
            src={url}
            alt={`Page ${pageNo} figure ${i + 1}`}
            className="max-h-96 w-full rounded-md border border-border/30 object-contain bg-white"
            loading="lazy"
          />
        ))}
      </div>
    </div>
  );
}

/** Text with the sentence that supports the clicked citation marked. */
function MarkedText({ text, claim }: { text: string; claim?: string }) {
  const sentence = claim ? findSupportingSentence(text, claim) : null;
  if (!sentence) return text;
  const start = text.indexOf(sentence);
  return (
    <>
      {text.slice(0, start)}
      <mark key={claim} data-cited className="highlight-sweep">
        {sentence}
      </mark>
      {text.slice(start + sentence.length)}
    </>
  );
}

function TextBlockWithTables({ content, claim }: { content: string; claim?: string }) {
  const repaired = useMemo(() => repairPdfText(content), [content]);
  const segments = useMemo(() => segmentTextWithTables(repaired), [repaired]);
  const captionMatch = repaired.match(/^((?:Table|Figure)\s+\d+:[^\n]{0,240})/i);

  if (segments.length === 1 && segments[0].kind === 'text') {
    return (
      <div className="space-y-2">
        {captionMatch && <SectionHeading title={captionMatch[1]} />}
        <p className="select-text whitespace-pre-wrap text-[15px] leading-7 text-foreground/90">
          <MarkedText text={segments[0].text} claim={claim} />
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {captionMatch && <SectionHeading title={captionMatch[1]} />}
      {segments.map((segment, idx) =>
        segment.kind === 'table' ? (
          <TableBlock
            key={idx}
            label="Detected Table"
            markdown={tableToMarkdown(segment.table)}
            rows={segment.table}
          />
        ) : (
          <p
            key={idx}
            className="select-text whitespace-pre-wrap text-[15px] leading-7 text-foreground/90"
          >
            <MarkedText text={segment.text} claim={claim} />
          </p>
        )
      )}
    </div>
  );
}

interface PageBlock {
  pageNo: number;
  contents: PageContentBlock[];
  metadata?: ChunkData['metadata'];
}

function groupChunksByPage(chunks: ChunkData[]): PageBlock[] {
  const pagesMap = new Map<number, PageBlock>();
  for (const chunk of chunks) {
    const pageNo = chunk.page_number;
    const meta = normalizeMetadata(chunk.metadata);
    if (!pagesMap.has(pageNo)) {
      pagesMap.set(pageNo, { pageNo, contents: [], metadata: meta });
    }
    const page = pagesMap.get(pageNo)!;
    page.contents.push(
      ...resolveBlocksFromChunk({ ...chunk, metadata: meta }).map((block) => ({
        ...block,
        chunkIndex: chunk.chunk_index,
      }))
    );
    if (meta?.header && !page.metadata?.header) {
      page.metadata = { ...page.metadata, ...meta };
    }
    if (meta?.footer) {
      page.metadata = { ...page.metadata, footer: meta.footer };
    }
  }
  return Array.from(pagesMap.values()).sort((a, b) => a.pageNo - b.pageNo);
}

export default function DocumentViewer({
  documentId: activeDocId,
  filename,
  citation,
  onClose,
}: DocumentViewerProps) {
  const activePageNumber = citation?.pageNumber ?? null;
  const [chunks, setChunks] = useState<ChunkData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRootRef = useRef<HTMLDivElement>(null);

  const isPdf = filename?.toLowerCase().endsWith('.pdf');
  const pages = useMemo(() => groupChunksByPage(chunks), [chunks]);

  useEffect(() => {
    const fetchContent = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/documents/content?id=${activeDocId}`);
        const data = await res.json();
        if (data.success) {
          setChunks(data.chunks);
        } else {
          setError(data.error || 'Failed to load document text');
        }
      } catch (err) {
        console.error(err);
        setError('Connection to server failed');
      } finally {
        setLoading(false);
      }
    };

    fetchContent();
  }, [activeDocId]);

  /* Scroll to cited page inside the viewer panel */
  useEffect(() => {
    if (activePageNumber === null || pages.length === 0) return;

    const timer = setTimeout(() => {
      const viewport = scrollRootRef.current;
      const page = document.getElementById(`viewer-page-${activePageNumber}`);
      const target = page?.querySelector('[data-cited]') ?? page;
      if (!viewport || !target) return;

      const viewportRect = viewport.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const offset = targetRect.top - viewportRect.top + viewport.scrollTop - (target === page ? 16 : 96);
      viewport.scrollTo({ top: offset, behavior: 'instant' });
    }, 150);

    return () => clearTimeout(timer);
  }, [citation, activePageNumber, pages]);

  const openExternalPdf = () => {
    if (!isPdf) return;
    const hash = activePageNumber ? `#page=${activePageNumber}` : '';
    window.open(`/api/documents/file?id=${activeDocId}${hash}`, '_blank');
  };

  return (
    <Card className="flex h-full min-h-0 flex-col gap-0 rounded-none border-none py-0 shadow-none ring-0">
      <CardHeader className="shrink-0 border-b border-border pb-3 pt-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <FileText className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate text-sm font-bold text-foreground" title={filename || ''}>
                {filename}
              </CardTitle>
              <CardDescription className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="flex items-center gap-1">
                  <Info className="h-3 w-3 text-muted-foreground" />
                  {pages.length > 0 ? `${pages.length} page${pages.length === 1 ? '' : 's'}` : 'Layout view'}
                </span>
                {activePageNumber !== null && (
                  <span className="text-primary">Showing page {activePageNumber}</span>
                )}
              </CardDescription>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isPdf && (
              <Button
                variant="ghost"
                size="icon"
                onClick={openExternalPdf}
                className="cursor-pointer text-muted-foreground transition-colors hover:text-primary"
                title="Open original PDF in new tab"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            )}
            {onClose && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="cursor-pointer text-muted-foreground transition-colors hover:text-primary"
                title="Close document" aria-label="Close document"
              >
                <PanelRightClose className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative min-h-0 flex-1 overflow-hidden bg-card/10 p-0">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="h-5 w-5 animate-spin text-primary" />
            <span>Loading document pages...</span>
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center p-4">
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-xs text-destructive">
              {error}
            </div>
          </div>
        ) : pages.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-muted-foreground">
            No page content found. Re-upload the document to rebuild the page index.
          </div>
        ) : (
          <div
            ref={scrollRootRef}
            className="h-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain"
          >
              <div className="flex flex-col gap-4 p-4 pb-6">
                {pages.map(({ pageNo, contents, metadata }) => {
                  const isHighlighted = activePageNumber === pageNo;
                  const header = metadata?.header;
                  const footer = metadata?.footer;

                  return (
                    <article
                      key={pageNo}
                      id={`viewer-page-${pageNo}`}
                      className={`relative rounded-xl border transition-all duration-300 ${
                        isHighlighted
                          ? 'border-foreground/30 bg-card'
                          : 'border-border/40 bg-card hover:border-border/60'
                      }`}
                    >
                      {/* Page chrome */}
                      <div className="flex items-center justify-between border-b border-border/30 px-4 py-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          Page {pageNo}
                        </span>
                        {isHighlighted && (
                          <span className="rounded bg-highlight px-2 py-0.5 text-xs font-semibold">
                            cited
                          </span>
                        )}
                      </div>

                      <div className="px-5 py-4">
                        {header && (
                          <div
                            className="mb-3 truncate border-b border-border/30 pb-2 text-xs text-muted-foreground"
                            title={header}
                          >
                            {header}
                          </div>
                        )}

                        <div className="space-y-4">
                          {contents.map((block, idx) => {
                            const sectionHeading = block.sectionTitle &&
                              !block.content.startsWith(block.sectionTitle)
                              ? block.sectionTitle
                              : null;

                            const isTable =
                              block.contentType === 'table' ||
                              Boolean(block.tableMarkdown) ||
                              Boolean(block.tableRows) ||
                              /\[Structured Table/i.test(block.content);

                            const wrap = (node: React.ReactNode) => (
                              <div key={idx} className="space-y-2">
                                {sectionHeading && <SectionHeading title={sectionHeading} />}
                                {node}
                              </div>
                            );

                            if (isTable) {
                              const tableMarkdown =
                                block.tableMarkdown ??
                                extractTableFromChunkContent(block.content)?.markdown;
                              const tableJson =
                                block.tableJson ??
                                extractTableFromChunkContent(block.content)?.json;
                              if (tableMarkdown || block.tableRows) {
                                return wrap(
                                  <TableBlock
                                    label={block.tableRows ? 'Detected Table' : 'Structured Table'}
                                    markdown={tableMarkdown}
                                    tableJson={tableJson}
                                    rows={block.tableRows}
                                  />
                                );
                              }
                            }

                            if (block.contentType === 'image_caption') {
                              const caption = block.content.replace(/^\[Image Caption[^\]]*\]\s*/i, '');
                              return wrap(
                                <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-3">
                                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700">
                                    <Image className="h-3 w-3" />
                                    Figure Caption
                                  </div>
                                  <p className="select-text text-[15px] leading-7 text-foreground/90">
                                    {caption}
                                  </p>
                                </div>
                              );
                            }

                            return wrap(
                              <TextBlockWithTables
                                content={block.content}
                                claim={block.chunkIndex === citation?.chunkIndex ? citation?.claim : undefined}
                              />
                            );
                          })}
                        </div>

                        {isPdf && (
                          <PageFigureGallery docId={activeDocId} pageNo={pageNo} />
                        )}

                        {footer && (
                          <div
                            className="mt-4 truncate border-t border-border/30 pt-2 text-right font-mono text-[10px] italic text-muted-foreground"
                            title={footer}
                          >
                            {footer}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
