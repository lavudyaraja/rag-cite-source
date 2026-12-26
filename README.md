# CiteLens

Ask questions about your documents and check every answer against the page it came from.

CiteLens is a full-stack Retrieval-Augmented Generation (RAG) app built with **Next.js 16**, **Neon Postgres with pgvector**, and **Gemini**. Upload a file, ask in English, Telugu or Hindi, and click any citation to see the sentence behind it.

**Live demo:** [rag-cite-source.vercel.app](https://rag-cite-source.vercel.app)

![A chat answer with its cited sentence highlighted in the document](docs/images/chat.jpg)

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [API](#api)
- [Deploying to Vercel](#deploying-to-vercel)
- [Known limits](#known-limits)

## Features

**Chat with sources**
- Streaming answers with a clickable citation for each claim
- Citations open the page and highlight the closest matching sentence
- Suggested questions, follow-ups, saved history and bookmarks
- Export to Word or PDF

**AI tools**
- Summarizer and document comparison
- Study mode: flashcards, quizzes and exam notes
- Mind maps
- Data extraction, with CSV download

**Workspace**
- Email and password accounts, or a guest workspace that lasts 7 days
- Documents, chats, collections and bookmarks are private to each user
- PDF, DOCX, TXT, Markdown, CSV and JSON, by drag and drop

**Developer tools**
- Pipeline graph for the last question, with the data behind each step
- Latency, rank fusion, token cost, LLM-judged answer scores, and a retrieval dry run

## How it works

```mermaid
flowchart LR
  subgraph Upload
    F[File] --> P[Parse<br/>text, tables, images] --> C[Chunk<br/>parent and child] --> E[Embed<br/>768 dimensions]
  end
  E --> DB[(Neon Postgres<br/>pgvector + full text)]
  subgraph Ask
    Q[Question] --> QE[Embed] --> V[Vector search]
    Q --> K[Keyword search]
    V --> R[Rank fusion<br/>RRF, top 5]
    K --> R
    R --> G[Gemini] --> A[Cited answer]
  end
  DB --> V
  DB --> K
```

1. **Parse.** Text is read page by page. Repeated headers and footers are separated, tables become Markdown, and Gemini describes images.
2. **Chunk.** Text splits at headings and paragraphs. Search runs on small chunks, and the answer is written from their full sections.
3. **Embed.** `gemini-embedding-2` turns each chunk into 768 numbers.
4. **Retrieve.** Cosine ranking and Postgres full-text search run in parallel over files the user may read. Reciprocal Rank Fusion scores each chunk `1 / (60 + rank)` in both lists.
5. **Answer.** Gemini writes from the top 5 chunks only and cites each one. If a model is unavailable, the next takes over.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui, Motion, Recharts, with effects from Aceternity UI and Vengeance UI |
| Database | Neon Postgres, pgvector |
| Embeddings | `gemini-embedding-2` |
| Chat models | `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`, then NVIDIA if a key is set |
| Sign-in | Server-side sessions in an httpOnly cookie, bcrypt password hashes |
| Parsing | unpdf, pdf-parse, mammoth |

## Getting started

You need Node.js 20.9 or later, a [Neon](https://neon.tech) database and a [Gemini API key](https://aistudio.google.com/).

```bash
git clone https://github.com/lavudyaraja/rag-cite-source.git
cd rag-cite-source
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev
```

Open [localhost:3000](http://localhost:3000). Tables are created on first use, so there is no migration step.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon connection string |
| `GEMINI_API_KEY` | Yes | Embeddings and answers |
| `GEMINI_CHAT_MODEL` | No | Overrides the first chat model |
| `ENABLE_QUERY_EXPANSION` | No | `true` adds three rephrasings to each search, at the cost of an extra model call |
| `NVIDIA_API_KEY` | No | Last-resort chat provider |
| `NVIDIA_CHAT_MODEL`, `NVIDIA_API_URL` | No | Override the NVIDIA defaults |

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build, including a type check |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |

## Project structure

```
src/
├── proxy.ts               Sends signed-out visitors to sign-in
├── app/
│   ├── landing/           Landing page and its sections
│   ├── auth/              Sign in, sign up
│   ├── dashboard/         Signed-in pages: chat, documents, tools, analytics
│   └── api/               Route handlers
├── components/
│   ├── layout/            App shell, sidebar, page frame, brand mark
│   ├── common/            Small shared pieces: fields, buttons, page badges
│   ├── chat/              Chat, history, citations
│   ├── documents/         Document viewer
│   ├── tools/             Summary, study, mind map, extraction, comparison
│   ├── analytics/         Developer tool charts
│   └── ui/                shadcn/ui and effect components
├── hooks/
├── lib/
│   ├── ai/                Models, prompts, AI tools, scoring, cost
│   ├── auth/              Sessions, accounts, rate limits
│   ├── db/                Client, schema, chat history, query logs
│   ├── documents/         Parsing, chunking, indexing, storage, access checks
│   ├── rag/               Retrieval, streaming, citation matching
│   ├── client/            Browser-side helpers
│   └── brand.ts           Product name, used everywhere
└── types/
public/samples/            Sample PDF, original text written for this project
docs/                      Screenshots and the original plan
```

Start with [`retrieval.ts`](src/lib/rag/retrieval.ts) for search, [`index-document.ts`](src/lib/documents/index-document.ts) for uploads, [`auth.ts`](src/lib/auth/auth.ts) for sign-in, and [`db-schema.ts`](src/lib/db/db-schema.ts) for the tables.

## API

Every route except `/api/auth/*` needs a signed-in session, and returns only that user's data.

| Route | Method | Purpose |
|---|---|---|
| `/api/auth/register`, `login`, `guest`, `logout` | POST | Start or end a session |
| `/api/auth/account` | PATCH | Change name or password |
| `/api/upload` | POST | Upload and index a file |
| `/api/documents` | GET, DELETE | List or delete documents |
| `/api/documents/embed` | POST | Continue indexing a long file |
| `/api/documents/sample` | POST | Add the sample PDF |
| `/api/query` | POST | Cited answer, as a stream |
| `/api/query/follow-ups` | POST | Questions to ask next |
| `/api/tools` | POST | Summary, study set, mind map, extraction, comparison |
| `/api/collections`, `/api/bookmarks` | GET, POST, DELETE | Saved groups and answers |
| `/api/chat/sessions` | GET, POST, DELETE | Chat history |
| `/api/retrieval/dry-run` | POST | Search without an answer |
| `/api/ragas/evaluate` | POST | Score an answer |
| `/api/analytics`, `/api/health` | GET | Latency figures, service status |

## Deploying to Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add `DATABASE_URL` and `GEMINI_API_KEY` under **Settings → Environment Variables**.
3. Deploy. The tables are created on the first request that needs them.

## Known limits

- Free Gemini keys allow 100 embeddings a minute. Longer files are searchable by keyword at once and finish indexing in steps.
- Uploads are limited to 4 MB on Vercel and 20 MB elsewhere.
- Summaries and other tools sample very long documents, and say so when they do.
- There is no password reset yet, because the app has no email service.
- On Vercel, figures extracted from PDFs are kept in temporary storage and can disappear from the viewer.

## Author

Built by [lavudyaraja](https://github.com/lavudyaraja). MIT licence.
