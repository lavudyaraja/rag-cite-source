export interface Document {
  id: string;
  filename: string;
  file_size: number;
  chunk_count: number;
  uploaded_at: string;
  summary?: string | null;
  tags?: string[] | null;
  /** Starter questions written when the file was indexed. */
  questions?: string[] | null;
  /** Shared example file: searchable by everyone, owned by no one. */
  is_sample?: boolean;
  /** Chunks still waiting for an embedding. */
  pending_embeddings?: number;
}

export interface RetrievedChunk {
  id: string;
  documentId: string;
  content: string;
  pageNumber: number;
  filename: string;
  chunkIndex: number;
  rrfScore: number;
  vectorRank: number | null;
  textRank: number | null;
  sourceQueries: string[];
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface RagasScores {
  faithfulness: number;
  answerRelevance: number;
  retrievalRecall: number;
}

export interface RagTrace {
  originalQuery: string;
  expandedQueries: string[];
  embeddingTimeMs: number;
  dbRetrievalTimeMs: number;
  llmStreamTimeMs?: number;
  totalChunksFound: number;
  retrievedChunks: RetrievedChunk[];
  totalLatencyMs: number;
  tokenUsage?: TokenUsage;
  ragasScores?: RagasScores;
  promptContext?: string;
  llmProvider?: 'gemini' | 'nvidia';
}

/** What a [Source N] citation in a saved answer points to. */
export interface MessageSource {
  documentId: string;
  filename: string;
  pageNumber: number;
  chunkIndex: number;
}

/** A clicked citation, plus the claim it was attached to. */
export interface ActiveCitation extends MessageSource {
  claim: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: MessageSource[];
  followUps?: string[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  selectedDocIds: string[];
  createdAt: string;
  updatedAt: string;
}
