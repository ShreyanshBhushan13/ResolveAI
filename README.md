# ResolveAI — Intelligent Support & Incident Triage Platform

An enterprise B2B SaaS **Support & Incident Triage Platform** built **100% in Java 21 + React (zero Python)**, combining **Spring Boot 3**, **MySQL 8**, **ChromaDB**, **Java Smile ML**, **Gemini Embeddings**, **Groq LLM**, and **Tailwind CSS**.

## Live Demo
- **Live App (Vercel):** https://resolveai-frontend-mu.vercel.app
- **Backend API (Render Docker):** https://resolveai-backend-stjf.onrender.com/api/health *(free tier wakes in ~30–50s after inactivity)*
- **Database (TiDB Cloud Serverless):** Lifetime-free MySQL-compatible cluster (`resolveai`)
- **Demo Accounts:** `admin@resolveai.io`, `agent@resolveai.io`, `user@resolveai.io` (password: `password123`), or click **Demo Access** / **Sign in with Google** on the login screen.

## Architecture

```mermaid
flowchart LR
    UI["React + Tailwind UI (:5173)"] -->|JWT REST API| API["Spring Boot 3 (:8080)"]
    API -->|Users, Tickets, Comments| DB["MySQL 8 (:3307)"]
    API -->|Auto-Triage <5ms| ML["Java Smile ML (TF-IDF + Naive Bayes)"]
    API -->|Chunk Overlap + Gemini Embeddings| Chroma["ChromaDB (:8000)"]
    API -->|Grounded Prompt + Top-3 Chunks| Groq["Groq LLM (openai/gpt-oss-20b)"]
```

## Screenshots

### AI-Powered Dashboard
![AI-Powered Dashboard](docs/screenshots/dashboard.png)

### Ticket Queue & AI Copilot Drawer
![Ticket Queue and AI Copilot](docs/screenshots/ticket-detail.png)

### Knowledge Base & Smart Document Search
![Knowledge Base](docs/screenshots/knowledge-base.png)

### AI Triage Insights & Confusion Matrix
![AI Triage Insights](docs/screenshots/ml-insights.png)

### Workspace Sign-In
![Workspace Sign-In](docs/screenshots/login.png)

## Key Features
- **Admin-Managed RBAC (`USER`, `AGENT`, `ADMIN`):**
  - Public self-registration is disabled (`403`); only `ADMIN` registers users, assigns roles, and can **Revoke / Restore** or delete access in **Team & Roles**.
  - Supports Email/Password login and optional **Google OAuth** (`POST /api/auth/google`).
- **Role-Isolated Ticket Desk:**
  - **`USER`:** Views only their own tickets & stats, uses **Draft with AI** when creating tickets, gets **Instant AI Self-Service**, marks tickets **This Solved My Issue**, or **Reopens** them.
  - **`AGENT` / `ADMIN`:** Views the **3-Column AI Dashboard**, filters by **Department / Date / Priority / Assigned to Me**, generates **conversation-aware AI Draft Replies** & **3-Bullet Thread Summaries**, and resolves tickets in one click (**Send & Mark Resolved**).
- **ChromaDB Vector Knowledge Base:** PDF ingestion (`Apache PDFBox`), overlapping chunking (`600` chars / `100` overlap), **Gemini Embeddings**, `58%` minimum similarity threshold, and **Smart Document Search**.
- **Java Smile ML Auto-Triage:** Pure-Java `DiscreteNaiveBayes` (`MULTINOMIAL`) with custom TF-IDF vectorizer and **Top-3 Keyword Explainability**.

## What Works Without External AI Keys
If you run without `GEMINI_API_KEY` and `GROQ_API_KEY`:
- **Works 100%:** Login/RBAC, Team & Roles (Grant/Revoke), Ticket Creation & Updates, **Java Smile ML Auto-Triage**, Department/Date Filters, Notification Bell, and Dashboard Analytics.
- **Requires API Keys:** PDF Knowledge Base indexing/search (`GEMINI_API_KEY`), AI Draft Replies, Thread Summaries, and Ticket Description Assist (`GROQ_API_KEY`).

## ML Dataset & Evaluation Limitations
- **Dataset:** [tickets_dataset.csv](backend/src/main/resources/data/tickets_dataset.csv) contains **980 template-generated synthetic support tickets** across 6 categories and 4 priorities.
- **Vectorizer & Classifier:** `TextVectorizer` computes IDF-weighted integer term counts (`int[]`) consumed by Smile `DiscreteNaiveBayes` (`MULTINOMIAL`).
- **Evaluation:** Uses a **stratified 80/20 split** by category (`784` train / `196` test) and reports macro & per-class precision/recall plus a confusion matrix. The `100%` test accuracy reflects clean synthetic templates rather than noisy production tickets.

## Engineering Tradeoffs & Consistency
- **Dual-Store Consistency (MySQL + ChromaDB):** PDF metadata and extracted text are saved in MySQL with `IndexingStatus` (`PENDING` → `INDEXED` or `FAILED` + error message). If ChromaDB indexing fails, the record is marked `FAILED` and can be retried via `POST /api/knowledge/documents/{id}/retry` without re-uploading.
- **Pagination & Query Efficiency:** `/api/tickets/paged` uses Spring Data `JpaSpecificationExecutor` for DB-level filtering (`status`, `priority`, `category`, `assignedToMe`, `q`) and pagination (`page`, `size`), and admin user deletion uses targeted FK queries instead of loading full tables.
- **Weak Retrieval Guardrail:** ChromaDB vector search enforces a `58%` minimum similarity threshold; if no chunks qualify, RAG declines to hallucinate and returns a grounded fallback message without calling Groq.

## Production Hardening Notes
- **Default Configuration:** [application.yml](backend/src/main/resources/application.yml) enforces `ddl-auto: validate` and requires an external `JWT_SECRET` with no fallback.
- **Demo Profile:** [application-demo.yml](backend/src/main/resources/application-demo.yml) and `@Profile("demo")` on `DataSeeder` isolate `ddl-auto: update` and seeded demo accounts to explicit local demo runs.

## API Overview
| Method & Path | Role | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/login`, `/google` | Public | Email/Password & Google ID-token login |
| `GET/POST /api/tickets` | Authenticated | List role-scoped tickets / create with ML auto-triage |
| `GET /api/tickets/paged` | Authenticated | DB-level filtered & paginated ticket queue |
| `POST /api/tickets/{id}/draft-reply` | Owner / Staff | RAG-grounded reply from ChromaDB + Groq |
| `POST /api/tickets/{id}/summarize` | Agent / Admin | 3-bullet conversation summary |
| `POST /api/tickets/{id}/resolve`, `/reopen` | Owner / Staff | Resolve or reopen a ticket |
| `GET/POST/DELETE /api/knowledge/*` | Agent / Admin | Upload, search, retry indexing, and manage PDF runbooks |
| `GET/POST /api/ml/*` | Authenticated | ML evaluation metrics & live prediction |
| `GET/POST/PATCH/DELETE /api/admin/users*` | Admin | Manage users, roles, revoke/restore, and delete access |

## Quick Start
1. Start Docker Desktop, then run `docker compose up -d`
2. Copy `.env.example` to `.env` and add `JWT_SECRET`, `GEMINI_API_KEY`, and `GROQ_API_KEY`
3. One-command Windows startup: `.\start.ps1` (or manually: `cd backend && .\mvnw.cmd test && .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=demo"` and `cd frontend && npm install && npm run dev`) → **`http://localhost:5173`**
