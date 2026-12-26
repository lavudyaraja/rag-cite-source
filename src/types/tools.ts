export type ToolId = 'summary' | 'flashcards' | 'quiz' | 'notes' | 'mindmap' | 'extract' | 'compare';

/** A statement and the page it came from. */
export interface Point {
  text: string;
  page: number | null;
}
export interface Flashcard {
  front: string;
  back: string;
  page: number | null;
}
export interface QuizQuestion {
  question: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explanation: string;
  page: number | null;
}
export interface Section {
  heading: string;
  points: Point[];
}
export interface ExtractedValue extends Point {
  /** What the value refers to in the document. */
  context: string;
}
export interface ExtractedField {
  field: string;
  /** Empty when the document does not state it. */
  values: ExtractedValue[];
}
export interface ComparisonRow {
  topic: string;
  a: Point;
  b: Point;
}

export interface ToolResults {
  summary: { overview: string; points: Point[] };
  flashcards: { cards: Flashcard[] };
  quiz: { questions: QuizQuestion[] };
  notes: { sections: Section[] };
  mindmap: { center: string; branches: Section[] };
  extract: { fields: ExtractedField[] };
  compare: { overview: string; rows: ComparisonRow[] };
}

export interface ToolResponse<T extends ToolId> {
  result: ToolResults[T];
  /** True when a long document was sampled instead of read in full. */
  partial: boolean;
}
