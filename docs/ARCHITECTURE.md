# High-Level Architecture Design (HLD)

**InSitu AI** is designed as a sovereign, modular, local-first AI document intelligence platform. The system strictly decouples presentation, business orchestration, vector search, and local LLM inference across three distinct runtime tiers: the **React Web UI**, the **Java Spring Boot Backend Gateway**, and the **Python FastAPI AI Engine**, backed by **FAISS Vector Storage** and the **Ollama Local LLM Engine**.

---

## System Topology & Subsystems

```mermaid
graph LR
    subgraph ClientLayer ["1. Presentation Layer"]
        ReactUI["React 18 Web UI<br/>(Library, Workspaces, Chat, Extraction Modal, Inspector)"]
    end

    subgraph BackendLayer ["2. Orchestration Layer"]
        SpringBoot["Java 24 Spring Boot Gateway<br/>(REST Controllers, SseEmitter, Metadata DB)"]
        LocalStorage["Local File Storage<br/>(storage/uploads & storage/documents.json)"]
    end

    subgraph AILayer ["3. AI & Retrieval Engine"]
        FastAPI["Python 3.11 FastAPI AI Service<br/>(Parser, Chunker, Hybrid Retriever, Entity Extractor)"]
        FAISS["FAISS IndexFlatIP Store<br/>(storage/vectors/*.index & *.json)"]
        BM25["BM25Okapi + Morphological Stemmer"]
    end

    subgraph LLMLayer ["4. Local Inference Engine"]
        Ollama["Ollama Local LLM Engine<br/>(qwen2.5:3b & nomic-embed-text)"]
    end

    ReactUI <-->|HTTP REST & SSE Stream| SpringBoot
    SpringBoot <-->|Async REST HTTP| FastAPI
    SpringBoot -->|Raw File Storage| LocalStorage
    FastAPI -->|Extract Raw Files| LocalStorage
    FastAPI <-->|Dense Search| FAISS
    FastAPI <-->|Keyword Search| BM25
    FastAPI <-->|Embeddings, Extraction & Chat| Ollama
```

---

## 1. Document Ingestion & Indexing Pipeline

```
[Web UI] ──(1. Upload File + Workspace)──> [Spring Boot]
                                               │
                                 (2. Save File & Metadata: UPLOADED)
                                               ▼
                                      [Local Filesystem]
                                               │
                                 (3. @Async Trigger /api/v1/index)
                                               ▼
                                      [FastAPI AI Engine]
                                               │
                                  ┌────────────┴────────────┐
                                  ▼                         ▼
                           (4. Parse & Chunk)        (5. Embeddings)
                          PyPDF / docx / txt / md    Ollama nomic-embed-text
                                  │                         │
                                  └────────────┬────────────┘
                                               ▼
                               (6. FAISS IndexFlatIP + Chunks JSON)
                                      `storage/vectors/`
                                               │
                                  (7. Status -> READY)
                                               ▼
                                      [Spring Boot Gateway]
```

### Ingestion Steps:
1. **Upload File**: User selects a file and assigns a sovereign Workspace (*e.g., General, Legal, Finance*) -> `POST /api/v1/documents?workspace=...`.
2. **Save File**: Java Backend saves raw file to `storage/uploads/` with a unique UUID.
3. **Save Metadata**: Java Backend records metadata in `Metadata DB` (`storage/documents.json`) with `status = UPLOADED` and assigned workspace.
4. **Trigger Indexing**: Java Backend dispatches an `@Async` HTTP call to Python AI Service (`POST /api/v1/index`).
5. **Parse & Chunk**: Python AI Service extracts text with selective Native OCR fallback (PyPDF text layer first; if $<30$ chars or image format, renders in-memory bitmap via PyMuPDF and runs RapidOCR), then applies recursive character chunking (500 chars, 50 overlap).
6. **Dense Embedding**: Embeddings are computed locally via Ollama (`nomic-embed-text`) with 30m keep-alive and L2-normalized.
7. **Index Persistence**: FAISS `IndexFlatIP` index (`.index`) and chunk metadata (`.json`) are written to `storage/vectors/`.
8. **Status Update**: Java Backend updates document status to `READY`.

---

## 2. Batch Structured Entity Extraction Pipeline

InSitu AI features zero-shot document classification and schema discovery, followed by batch entity extraction across workspace files:

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Web UI
    participant Modal as ExtractionModal (React)
    participant Backend as DocumentController (Spring Boot)
    participant AI as FastAPI (/api/v1/extract)
    participant Extractor as EntityExtractor (Python)
    participant Ollama as Ollama (/api/chat)

    opt Auto-Detect Schema
        User->>Modal: Click "Auto-Detect Schema from Files"
        Modal->>Backend: POST /api/v1/documents/extract/schema (sampleDocIds)
        Backend->>AI: POST /api/v1/extract/schema
        AI->>Extractor: suggest_schema(sampleDocIds)
        Extractor->>Ollama: Zero-shot classification prompt (JSON mode)
        Ollama-->>Extractor: {"document_type": "...", "suggested_fields": [...]}
        Extractor-->>AI: Schema result
        AI-->>Backend-->>Modal: Pre-fills column fields in UI
    end

    User->>Modal: Click "Start Extraction"
    Modal->>Modal: Display animated gradient shimmer progress screen
    Modal->>Backend: POST /api/v1/documents/extract (docIds, fields)
    Backend->>AI: POST /api/v1/extract
    AI->>Extractor: extract_from_documents(docIds, fields)
    
    loop For each document in workspace
        Extractor->>Extractor: Read top text chunks from storage/vectors/{id}.json
        Extractor->>Ollama: POST /api/chat with field extraction prompt (format: json)
        Ollama-->>Extractor: Structured JSON record
        Extractor->>Extractor: Aggregate into table row data
    end

    Extractor-->>AI: {"status": "success", "columns": [...], "rows": [...]}
    AI-->>Backend-->>Modal: Extraction Results

    Modal->>Modal: Render Table Preview & File Name input bar
    User->>Modal: Click "Save CSV File"
    Modal->>User: Open native Windows "Save As..." dialog (showSaveFilePicker)
```

---

## 3. RAG Streaming Query Execution Flow

```
[User Query] ──> [Spring Boot Gateway] ──> [FastAPI AI Engine]
                                                    │
                                     (Intent Routing & Entity Check)
                                                    │
                                  ┌─────────────────┴─────────────────┐
                                  ▼                                   ▼
                         [Direct Assistant]               [Hybrid Retrieval]
                       (Conversational query)             1. FAISS Cosine Search
                                                          2. Token Stemming (BM25)
                                                          3. Score: 0.7*dense + 0.3*sparse
                                                                      │
                                                          [Top-K Context Chunks]
                                                                      │
                                                          [Ollama qwen2.5:3b Stream]
                                                                      │
                                                          [SSE Token & Citation Stream]
                                                                      │
                                                          [Web UI Token Render]
```

---

## Runtime Tier Responsibilities

### 1. Presentation Tier (React 18 + Vite)
- **Workspaces Manager**: Organizes documents into sovereign knowledge compartments with instant pill switching.
- **Library View**: Multi-format file uploader (PDF, DOCX, TXT, MD, Images), status tracking, and batch extraction launcher.
- **Extraction Modal**: Animated gradient progress screen, dynamic schema suggestion, editable column tags, table preview, custom filename editing, and native Windows "Save As..." dialog (`window.showSaveFilePicker`).
- **Chat View & Session Management**: Persistent chat sessions in `localStorage`, inline thread renaming in sidebar and top header, scoped retrieval (workspace or document-scoped), real-time SSE token rendering, and interactive Citation Inspector.
- **Application Error Boundary**: Fault-tolerant crash prevention preventing blank screens.

### 2. Backend Gateway Tier (Java 24 / Spring Boot 3.5)
- **Package Base**: `com.insitu.backend`.
- **API Controllers**: `DocumentController`, `WorkspaceController`, `ChatController`, `HealthController`.
- **Storage Management**: Atomic file writes to `storage/uploads` and `storage/documents.json`.
- **HTTP Client Security**: Outbound `RestClient` configured with a 5-minute read timeout (`Duration.ofMinutes(5)`) to accommodate heavy local LLM inference batches.

### 3. AI & Retrieval Tier (Python 3.11 FastAPI)
- **Document Parser**: Extracts plain text from PDF (PyPDF), DOCX (python-docx), Markdown, and TXT.
- **Hybrid Retriever**: Cosine inner-product dense search (FAISS) combined with morphological stemmed keyword search (BM25Okapi).
- **Entity Extractor**: Zero-shot classifier and JSON-mode structured batch extractor.
- **Tool Executor**: Autonomous agent function calling loop (`get_system_time`, `list_documents`, `search_documents`).

### 4. Local Inference Engine (Ollama)
- `qwen2.5:3b`: Fast, lightweight language generation, tool calling, and structured JSON extraction.
- `nomic-embed-text`: 768-dimensional dense vector embeddings with cosine similarity.
