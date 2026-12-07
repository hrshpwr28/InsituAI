# InSitu AI - Sovereign Local Document Intelligence Platform

## Executive Summary & Vision

**InSitu AI** is a production-grade, local-first AI document intelligence platform. It provides document ingestion, sovereign knowledge compartments (workspaces), asynchronous parsing, dense vector indexing, hybrid retrieval with morphological stemming, zero-shot schema auto-detection, batch structured entity extraction to CSV spreadsheets, and Retrieval-Augmented Generation (RAG) using local LLMs.

Unlike simple AI prototypes or wrappers, InSitu AI emphasizes software engineering quality: clean architecture, modular service separation, robust error handling, state persistence, and **zero reliance on external cloud AI APIs**. All documents, vector embeddings, and LLM inferences remain 100% private on the user's local system.

---

## Key Platform Capabilities

### 1. Sovereign Workspaces & Knowledge Compartments
- Organize documents into sovereign knowledge compartments (*e.g., General, Legal, Finance, Academic*).
- Scope chat inquiries and batch extractions to specific workspaces or cross-search the entire library.

### 2. Multi-Format Ingestion & Parsing
- Ingests **PDF**, **DOCX**, **TXT**, and **Markdown (`.md`)** files.
- Asynchronous status processing lifecycle (`UPLOADED` -> `PROCESSING` -> `READY` / `FAILED`).
- Document metadata tracking (checksum, original file name, size, page count, upload timestamp, workspace tag).

### 3. Enhanced Hybrid Retrieval Pipeline (FAISS + BM25 + Stemming)
- **Dense Vector Search**: FAISS `IndexFlatIP` with L2-normalized cosine embeddings (`nomic-embed-text`).
- **Morphological Word Stemmer**: Rule-based English stemmer normalizing plurals and verb suffixes (*e.g., "undertakings" $\leftrightarrow$ "undertaking"*).
- **Sparse Keyword Search**: `BM25Okapi` re-ranking over candidate chunks.
- **Combined Scoring & Keyword Boosting**: Weighted hybrid scoring ($0.7 \times \text{semantic} + 0.3 \times \text{bm25}$) with exact substring relevance boosting.

### 4. Zero-Shot Dynamic Schema Discovery & CSV Export
- **Dynamic Classification**: Zero-shot AI classifier inspects sample document chunks and determines the document type and 5–7 optimal columns.
- **Batch Entity Extraction**: Extracts structured tabular entities across all documents in a workspace via JSON-mode local inference.
- **Interactive File Naming & Windows Save As**: Interactive filename customizer with native Windows `showSaveFilePicker` "Save As..." dialog support.

### 5. Retrieval-Augmented Generation (RAG)
- Token-by-token **Server-Sent Events (SSE)** streaming.
- Grounded prompt assembly with strict page citation enforcement (`[Page <N>]`).
- Interactive **Citation Inspector** panel in the web UI.
- Contextual intent classification routing general conversational queries vs. document-grounded queries.

### 6. Agentic Function Calling & Self-Healing Launcher
- Autonomous tool execution loop supporting system time query, document library listing, and hybrid document search.
- Development launcher (`scripts/run_local.ps1`) automatically detecting and launching the Ollama engine, Conda environment, Spring Boot backend, and React dev server.

---

## Technical Stack

| Tier | Component | Technology |
| :--- | :--- | :--- |
| **Frontend** | Single Page Application | React 18, Vite, Custom Vanilla CSS, Lucide Icons, ErrorBoundary |
| **Backend API** | Orchestration & Storage | Java 24, Spring Boot 3.5, RestClient, SseEmitter |
| **AI Service** | Embedding & Retrieval | Python 3.11, FastAPI, FAISS, rank_bm25, PyPDF, python-docx |
| **LLM Engine** | Local Inference | Ollama (`qwen2.5:3b`, `nomic-embed-text`) |
| **Deployment** | Local & Containerized | PowerShell / Bash Automation Scripts, Docker, Docker Compose |

---

## Architectural Principles

1. **Local-First Privacy**: User documents, vector indices, and conversation histories never leave the local machine.
2. **Decoupled Service Layers**: Business orchestration in Spring Boot is strictly independent of Python AI execution algorithms.
3. **Fail-Safe Fallbacks**: Graceful error handling, application-level error boundaries, and fallback model lists ensure application stability even when Ollama is offline.
4. **Configurable Execution**: Environment-driven pathing and customizable hyper-parameters allow running locally or inside Docker without hardcoded paths.
