'use client';

import React from 'react';

interface CitationHighlighterProps {
  text: string;
  /** Receives the zero-based source index and the sentence the citation supports. */
  onCitationClick: (sourceIndex: number, claim: string) => void;
}

/** Renders an answer with bold text, bullets and clickable [Source N] citations. */
export default function CitationHighlighter({ text, onCitationClick }: CitationHighlighterProps) {
  // Models often group citations as [Source 1, Source 2]; split them into one button each.
  const normalized = text
    .replace(/\[Source \d+(?:\s*,\s*(?:Source )?\d+)+\]/g, (group) =>
      (group.match(/\d+/g) ?? []).map((n) => `[Source ${n}]`).join(' ')
    )
    .replace(/^(\s*)[*-] /gm, '$1• ')
    .replace(/^#{1,6} +(.+)$/gm, (_, title: string) => `**${title.replace(/\*\*/g, '')}**`);

  const parts = normalized.split(/(\[Source \d+\]|\*\*[^*\n]+\*\*)/g);

  /** The sentence that ends at this citation. */
  const claimBefore = (index: number) => {
    const before = parts
      .slice(0, index)
      .join('')
      .replace(/\*\*/g, '')
      .replace(/(\s*\[Source \d+\])+\s*$/, '');
    const line = before.slice(before.lastIndexOf('\n') + 1).replace(/\[Source \d+\][.,;]?/g, '. ');
    return line.trim().split(/(?<=[.!?])\s+/).pop() ?? '';
  };

  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, idx) => {
        const citation = part.match(/^\[Source (\d+)\]$/);
        if (citation) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onCitationClick(Number(citation[1]) - 1, claimBefore(idx))}
              aria-label={`Open source ${citation[1]}`}
              className="mx-0.5 inline-flex h-5.5 min-w-5.5 cursor-pointer items-center justify-center rounded-md bg-highlight px-1.5 text-xs font-bold text-foreground transition-transform hover:-translate-y-0.5"
            >
              {citation[1]}
            </button>
          );
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}
