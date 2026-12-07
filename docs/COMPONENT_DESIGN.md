# Subsystem & Component Architecture Design

This document details the modular component structure of **InSitu AI** across the React Web Frontend, Java Spring Boot Backend Gateway, and Python FastAPI AI Engine.

---

## Component Architecture Diagram

```mermaid
graph TD
    subgraph Client ["Frontend Tier (React 18 + Vite)"]
        UI_ErrorBoundary["ErrorBoundary (Root Crash Protection)"]
        UI_ChatView["ChatView (Dialogue & Citation Inspector)"]
        UI_LibraryView["LibraryView (Workspace Manager & Document Table)"]
        UI_ExtractModal["ExtractionModal (Schema Auto-Detect, Progress Bar, CSV Export)"]
        UI_SettingsView["SettingsView (System Health & RAG Parameters)"]
        UI_Sidebar["Sidebar (Navigation & Sovereign Branding)"]
        UI_ChatContext["ChatContext (Conversation State & LocalStorage Persistence)"]
        UI_DocsContext["DocumentsContext (Workspaces & Document Queue)"]
        UI_ApiClient["chatApi / documentApi (Fetch, SSE Stream & Extraction Endpoints)"]
        
        UI_ErrorBoundary --> UI_ChatView
        UI_ErrorBoundary --> UI_LibraryView
        UI_ErrorBoundary --> UI_SettingsView
        UI_LibraryView --> UI_ExtractModal
        UI_LibraryView --> UI_DocsContext
        UI_ChatView --> UI_ChatContext
        UI_ChatView --> UI_DocsContext
        UI_ChatContext --> UI_ApiClient
        UI_DocsContext --> UI_ApiClient
        UI_ExtractModal --> UI_ApiClient
    end

    subgraph Backend ["Backend Gateway Tier (Java 24 Spring Boot 3.5)"]
        BE_DocController["DocumentController (/api/v1/documents, /extract, /extract/schema)"]
        BE_WsController["WorkspaceController (/api/v1/workspaces)"]
        BE_ChatController["ChatController (/api/v1/chat & /api/v1/chat/stream)"]
        BE_HealthController["HealthController (/api/v1/health)"]
        BE_DocService["DocumentService (Lifecycle, Workspaces, Extraction Orchestration)"]
        BE_StorageService["LocalStorageService (Raw File FS Storage: storage/uploads)"]
        BE_DocRepo["InMemoryDocumentRepository (Metadata Persistence: storage/documents.json)"]
        BE_HttpAiClient["HttpAiClient (RestClient Outbound Proxy with 5-Min Timeout)"]

        BE_DocController --> BE_DocService
        BE_WsController --> BE_DocService
        BE_DocService --> BE_StorageService
        BE_DocService --> BE_DocRepo
        BE_DocService --> BE_HttpAiClient
        BE_ChatController --> BE_HttpAiClient
        BE_HealthController --> BE_DocService
    end

    subgraph AIEngine ["AI & Retrieval Tier (Python 3.11 FastAPI Engine)"]
        AI_Main["main.py (FastAPI App, Extract & Chat Handlers)"]
        AI_Parser["parser.py (PyPDF, python-docx, TXT, MD Parsers)"]
        AI_Chunker["chunker.py (Recursive Character Text Splitter)"]
        AI_Embedder["embedder.py (Httpx Client to Ollama /api/embeddings)"]
        AI_VectorStore["vector_store.py (FAISS IndexFlatIP & Chunk JSON Persistence)"]
        AI_Retriever["retriever.py (Dense FAISS + Stemmed BM25Okapi Re-Ranker)"]
        AI_ChatService["chat.py (Intent Classifier, System Prompt & Agent Loop)"]
        AI_Extractor["extractor.py (Zero-Shot Classifier & JSON Mode Extractor)"]
        AI_Tools["tools.py (Function Call Handlers & JSON Schemas)"]

        AI_Main --> AI_Parser
        AI_Main --> AI_Chunker
        AI_Main --> AI_Embedder
        AI_Main --> AI_VectorStore
        AI_Main --> AI_Retriever
        AI_Main --> AI_ChatService
        AI_Main --> AI_Extractor
        AI_Retriever --> AI_Embedder
        AI_Retriever --> AI_VectorStore
        AI_ChatService --> AI_Retriever
        AI_ChatService --> AI_Tools
        AI_Extractor --> AI_Tools
    end

    subgraph Engine ["Local Inference Engine (Ollama)"]
        Ollama_LLM["Ollama /api/chat (qwen2.5:3b)"]
        Ollama_Embed["Ollama /api/embeddings (nomic-embed-text)"]
    end

    subgraph Storage ["Local Storage Disk"]
        FS_Uploads["storage/uploads/ (Raw PDF, DOCX, TXT, MD Files)"]
        FS_Vectors["storage/vectors/ (FAISS .index & Chunks .json)"]
        FS_Meta["storage/documents.json (Document Metadata Database)"]
    end

    UI_ApiClient -->|HTTP REST / SSE Stream| BE_DocController
    UI_ApiClient -->|HTTP REST / SSE Stream| BE_ChatController
    BE_HttpAiClient -->|HTTP REST| AI_Main
    AI_Embedder -->|HTTP POST| Ollama_Embed
    AI_ChatService -->|HTTP Stream POST| Ollama_LLM
    AI_Extractor -->|HTTP POST (format: json)| Ollama_LLM

    BE_StorageService --> FS_Uploads
    BE_DocRepo --> FS_Meta
    AI_Parser --> FS_Uploads
    AI_VectorStore --> FS_Vectors
```

---

## Detailed Subsystem Responsibilities

### 1. Presentation Tier (`frontend/src`)
- **`ErrorBoundary.jsx`**: Global application error boundary catching rendering issues and displaying formatted recovery cards.
- **`LibraryView.jsx`**: Displays document table, folder/workspace filters, upload dropzone, and extraction trigger button.
- **`ExtractionModal.jsx`**:
  - Modal with preset templates (*Student Undertaking, Fee Receipts, Exam Results, Legal Contracts*).
  - **"🪄 Auto-Detect Schema from Files"**: Zero-shot AI classifier suggesting columns.
  - Animated progress bar and status counter during model inference.
  - Structured results table with sticky headers.
  - Interactive **File Name** input and native Windows **Save As** file dialog.
- **`ChatView.jsx`**: Interactive chat interface with dual Workspace Selector and Document Scope Selector, real-time token streaming, and citation inspector drawer.
- **`DocumentsContext.jsx`**: React Context managing document list, sovereign workspaces, upload queue, and live status polling.

### 2. Backend Gateway Tier (`backend/src/main/java/com/insitu/backend`)
- **`DocumentController`**: Handles multipart uploads (`POST /api/v1/documents?workspace=...`), document retrieval, deletion, and extraction proxying (`/extract`, `/extract/schema`).
- **`WorkspaceController`**: Exposes workspace folder listing.
- **`ChatController`**: Exposes synchronous and SSE streaming chat endpoints (`POST /api/v1/chat/stream`).
- **`HttpAiClient`**: Outbound HTTP client configured with `JdkClientHttpRequestFactory` and a 5-minute timeout (`Duration.ofMinutes(5)`) for long-running batch LLM extractions.
- **`InMemoryDocumentRepository`**: Thread-safe metadata repository with atomic disk synchronization to `storage/documents.json`.

### 3. AI & Retrieval Tier (`ai/`)
- **`main.py`**: FastAPI routing layer exposing `/health`, `/api/v1/index`, `/api/v1/retrieve`, `/api/v1/chat`, `/api/v1/models`, `/api/v1/extract`, and `/api/v1/extract/schema`.
- **`extractor.py` (`EntityExtractor`)**:
  - `suggest_schema()`: Zero-shot inspects sample document chunks and determines document type and 5–7 optimal columns.
  - `extract_from_documents()`: Iterates through workspace files, runs structured JSON inference via Ollama, and aggregates tabular rows.
- **`retriever.py` (`Retriever`)**:
  - `tokenize_and_stem()`: Rule-based English morphological stemmer normalizing plurals and verb suffixes.
  - Dense cosine similarity + sparse stemmed BM25Okapi scoring with keyword boosting.
- **`chat.py` (`ChatService`)**: Manages conversational intent routing, citation-enforced system prompts, and tool calling loops with content-first document search fallbacks.
