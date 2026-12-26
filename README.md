# CiteLens

Ask questions about your documents and check every answer against the page it came from.

CiteLens is a Retrieval-Augmented Generation (RAG) app built with **Next.js 16**, **Neon PostgreSQL (pgvector)** and **Gemini**. The product name lives in `src/lib/brand.ts`.

---

## Features

### Workspace
- Email and password accounts with server-side sessions, plus guest workspaces that are deleted after 7 days
- Private documents, chats, collections and bookmarks for each user
- Upload by drag and drop: **PDF, DOCX, TXT, Markdown, CSV, JSON**
- Chat with streaming answers, suggested questions, follow-ups and saved history
- Click a citation to open its page with the closest matching sentence highlighted
- Export chats and results to Word, PDF or CSV

### AI tools
- Summarizer, document comparison, mind maps and data extraction
- Study mode: flashcards, quizzes and exam notes
- Results in English, Telugu or Hindi, each with page references

### Retrieval
- 768-dimension **Gemini** embeddings with exact cosine ranking over the user's own chunks
- PostgreSQL full-text search (GIN index)
- **Reciprocal Rank Fusion (RRF)** of both rankings
- Parent-child chunks: search on small chunks, answer from the full section
- Optional LLM query expansion

### Developer tools
- Pipeline graph, latency breakdown, rank fusion heatmap
- LLM-judged answer scoring, token and cost estimate, retrieval dry run

---

## Tech stack

| Layer | Technology |
|--------|------------|
| Framework | Next.js 16 (App Router), React 19 |
| UI | Tailwind CSS 4, shadcn/ui, Motion, Recharts; effects from Aceternity UI and Vengeance UI |
| Database | Neon Serverless PostgreSQL + pgvector |
| Embeddings | `gemini-embedding-2` |
| Chat | `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`, then NVIDIA if a key is set |
| Parsing | unpdf, pdf-parse, mammoth |

---

## Prerequisites

- **Node.js** 20+
- **Neon** PostgreSQL database with `pgvector` extension
- **Gemini API key** ([Google AI Studio](https://aistudio.google.com/))
- *(Optional)* **NVIDIA API key** for a second chat provider ([NVIDIA Build](https://build.nvidia.com/))

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in values:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string |
| `GEMINI_API_KEY` | Yes* | Google Gemini API key |
| `NVIDIA_API_KEY` | No | NVIDIA API key (chat fallback) |
| `NVIDIA_CHAT_MODEL` | No | Default: `qwen/qwen4-35b-a3b` |
| `NVIDIA_API_URL` | No | Default: `https://integrate.api.nvidia.com/v1/chat/completions` |
| `GEMINI_CHAT_MODEL` | No | Default: `gemini-3.5-flash-lite` |
| `ENABLE_QUERY_EXPANSION` | No | Set `true` to enable LLM query expansion (uses extra API calls) |

\* Embeddings require Gemini. Chat can fall back to NVIDIA if Gemini quota is exceeded.

**Never commit `.env.local` or API keys to Git.**

---

## Local development

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for production

```bash
npm run build
npm start
```

---

## Database setup

Tables are created and upgraded automatically on first use. See `src/lib/db-schema.ts`.

Ensure your Neon project has the **pgvector** extension:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

---

## Project structure

```
rag-cite-source/
├── src/
│   ├── app/
│   │   ├── api/          # REST + SSE routes (query, upload, documents, chat)
│   │   ├── auth/         # Sign in / sign up
│   │   ├── dashboard/    # Workspace, AI tools, analytics
│   │   └── landing/      # Landing page
│   ├── components/       # UI + chat + analytics components
│   ├── lib/              # Parser, retrieval, Gemini, LLM provider, DB
│   └── types/
├── public/
├── .env.example
└── README.md
```

---

## Deploy on Vercel

### Option A — GitHub integration (recommended)

1. Push this repo to GitHub (see below).
2. Go to [vercel.com/new](https://vercel.com/new).
3. Import **lavudyaraja/rag-cite-source**.
4. Add environment variables from `.env.example`.
5. Deploy.

### Option B — Vercel CLI

```bash
npm i -g vercel
vercel login
vercel --prod
```

Set the same environment variables in the Vercel project **Settings → Environment Variables**.

### Vercel notes

- `DATABASE_URL` must be reachable from Vercel serverless functions.
- Original files are stored in the database and cached in `.uploads/` (the temp folder on Vercel). Extracted figures are only cached, so on Vercel they disappear when the function restarts.
- Increase function timeout in `vercel.json` if large PDF parsing times out (Pro plan).

---

## API overview

All endpoints except `/api/auth/*` need a signed-in session.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/{register,login,guest,logout}` | POST | Start or end a session |
| `/api/auth/account` | PATCH | Change name or password |
| `/api/upload` | POST | Upload and index a document |
| `/api/documents` | GET/DELETE | List or delete documents |
| `/api/documents/sample` | POST | Add the sample PDF to the library |
| `/api/query` | POST | RAG answer (SSE stream) |
| `/api/tools` | POST | Summary, study set, mind map, extraction, comparison |
| `/api/collections`, `/api/bookmarks` | GET/POST/DELETE | Saved groups and answers |
| `/api/chat/sessions` | GET/POST/DELETE | Chat history |
| `/api/retrieval/dry-run` | POST | Retrieval without an answer |
| `/api/analytics`, `/api/health` | GET | Latency figures and service status |

---

## GitHub

```bash
git remote add origin https://github.com/lavudyaraja/rag-cite-source.git
git branch -M main
git push -u origin main
```

---

## License

MIT

---

## Author

Built by [lavudyaraja](https://github.com/lavudyaraja)
