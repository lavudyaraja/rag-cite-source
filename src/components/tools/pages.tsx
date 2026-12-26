'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import ExportButtons from '@/components/common/export-buttons';
import PageRef from '@/components/common/page-ref';
import { plainButton } from '@/components/layout/page-frame';
import { Flashcards, MindMap, PointText, Quiz, SectionList } from './results';
import ToolPage from './tool-page';
import { exportCsv, sectionsToBlocks } from '@/lib/client/export';

interface Props {
  initialDocument?: string;
}

const Actions = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-8 flex flex-wrap gap-2">{children}</div>
);

export function SummaryTool({ initialDocument }: Props) {
  return (
    <ToolPage
      title="Summarizer"
      description="Get the main message and key points of a document, each with its page."
      modes={[{ id: 'summary', label: 'Summary' }]}
      action="Summarize"
      initialDocument={initialDocument}
    >
      {({ result }, [doc]) => (
        <>
          <Actions>
            <ExportButtons
              title={`Summary of ${doc.filename}`}
              blocks={() => [
                { kind: 'paragraph', text: result.overview },
                ...sectionsToBlocks([{ heading: 'Key points', points: result.points }]),
              ]}
            />
          </Actions>
          <p className="mb-9 max-w-3xl text-xl leading-relaxed">{result.overview}</p>
          <SectionList sections={[{ heading: 'Key points', points: result.points }]} doc={doc} />
        </>
      )}
    </ToolPage>
  );
}

export function StudyTool({ initialDocument }: Props) {
  return (
    <ToolPage
      title="Study mode"
      description="Turn a document into flashcards, a quiz or exam notes."
      modes={[
        { id: 'flashcards', label: 'Flashcards' },
        { id: 'quiz', label: 'Quiz' },
        { id: 'notes', label: 'Exam notes' },
      ]}
      action="Create"
      initialDocument={initialDocument}
    >
      {(output, [doc]) => {
        if (output.tool === 'flashcards') return <Flashcards cards={output.result.cards} doc={doc} />;
        if (output.tool === 'quiz') return <Quiz questions={output.result.questions} doc={doc} />;
        const { sections } = output.result;
        return (
          <>
            <Actions>
              <ExportButtons title={`Notes on ${doc.filename}`} blocks={() => sectionsToBlocks(sections)} />
            </Actions>
            <SectionList sections={sections} doc={doc} />
          </>
        );
      }}
    </ToolPage>
  );
}

export function MindMapTool({ initialDocument }: Props) {
  return (
    <ToolPage
      title="Mind maps"
      description="See how the main ideas of a document fit together."
      modes={[{ id: 'mindmap', label: 'Mind map' }]}
      action="Draw the map"
      initialDocument={initialDocument}
    >
      {({ result }, [doc]) => <MindMap {...result} doc={doc} />}
    </ToolPage>
  );
}

export function CompareTool({ initialDocument }: Props) {
  return (
    <ToolPage
      title="Compare documents"
      description="Find where two documents differ, topic by topic."
      modes={[{ id: 'compare', label: 'Compare' }]}
      action="Compare"
      initialDocument={initialDocument}
    >
      {({ result }, [a, b]) => (
        <>
          <Actions>
            <ExportButtons
              title={`${a.filename} and ${b.filename}`}
              blocks={() => [
                { kind: 'paragraph', text: result.overview },
                ...sectionsToBlocks(
                  result.rows.map((row) => ({
                    heading: row.topic,
                    points: [
                      { ...row.a, text: `${a.filename}: ${row.a.text}` },
                      { ...row.b, text: `${b.filename}: ${row.b.text}` },
                    ],
                  }))
                ),
              ]}
            />
          </Actions>
          <p className="mb-8 max-w-3xl text-xl leading-relaxed">{result.overview}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left align-top leading-relaxed">
              <thead>
                <tr className="border-b-2 border-foreground">
                  <th className="w-1/5 py-3 pr-5 font-semibold">Topic</th>
                  <th className="w-2/5 break-words py-3 pr-5 font-semibold">{a.filename}</th>
                  <th className="w-2/5 break-words py-3 font-semibold">{b.filename}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.topic} className="border-b border-border align-top">
                    <th scope="row" className="py-4 pr-5 font-semibold">
                      {row.topic}
                    </th>
                    <td className="py-4 pr-5">
                      <PointText point={row.a} doc={a} />
                    </td>
                    <td className="py-4">
                      <PointText point={row.b} doc={b} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ToolPage>
  );
}

export function ExtractTool({ initialDocument }: Props) {
  const [fields, setFields] = useState('People\nDates\nMeasurements and quantities');
  return (
    <ToolPage
      title="Data extraction"
      description="Pull specific facts out of a document and download them as a spreadsheet."
      modes={[{ id: 'extract', label: 'Extract' }]}
      action="Extract data"
      initialDocument={initialDocument}
      hideLanguage
      getFields={() => fields.split('\n')}
      extraFields={
        <div>
          <label htmlFor="extract-fields" className="mb-2 block text-sm font-semibold">
            What to extract, one per line
          </label>
          <textarea
            id="extract-fields"
            rows={4}
            required
            value={fields}
            onChange={(e) => setFields(e.target.value)}
            className="w-full rounded-lg border border-input px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-3 focus:ring-primary/15 sm:text-sm"
          />
        </div>
      }
    >
      {({ result }, [doc]) => (
        <>
          <Actions>
            <button
              type="button"
              className={plainButton}
              onClick={() =>
                exportCsv(`Data from ${doc.filename}`, [
                  ['Field', 'Value', 'What it refers to', 'Page'],
                  ...result.fields.flatMap((f) => f.values.map((v) => [f.field, v.text, v.context, String(v.page ?? '')])),
                ])
              }
            >
              <Download className="h-4 w-4" aria-hidden />
              CSV for Excel
            </button>
          </Actions>
          <div className="flex flex-col gap-10">
            {result.fields.map((f) => (
              <section key={f.field}>
                <h3 className="flex items-baseline gap-2 text-lg font-semibold">
                  {f.field}
                  {f.values.length > 0 && (
                    <span className="text-sm font-normal text-muted-foreground">{f.values.length} found</span>
                  )}
                </h3>
                {f.values.length === 0 ? (
                  <p className="mt-2 text-muted-foreground">Not stated in this document.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-xl border border-border">
                    <table className="w-full table-fixed text-left">
                      <thead className="bg-secondary text-sm text-muted-foreground">
                        <tr>
                          <th className="w-[36%] px-4 py-2.5 font-medium">Value</th>
                          <th className="px-4 py-2.5 font-medium">What it refers to</th>
                          <th className="w-20 px-4 py-2.5 font-medium">Page</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {f.values.map((v, i) => (
                          <tr key={i} className="align-top">
                            <td className="break-words px-4 py-3 font-semibold">{v.text}</td>
                            <td className="break-words px-4 py-3 text-muted-foreground">{v.context}</td>
                            <td className="px-2.5 py-3">
                              <PageRef documentId={doc.id} filename={doc.filename} page={v.page} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </ToolPage>
  );
}
