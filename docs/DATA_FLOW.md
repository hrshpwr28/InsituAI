# Ingestion, Indexing & Extraction Data Flow Sequence

This document describes the end-to-end data flow when users upload documents, create workspaces, and execute batch structured entity extractions in **InSitu AI**.

---

## 1. Document Ingestion & Indexing Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Web UI
    participant UI_Docs as DocumentsContext
    participant Backend as DocumentController (Spring Boot)
    participant LocalStorage as LocalStorageService
    participant DocRepo as InMemoryDocumentRepository
    participant AiClient as HttpAiClient (@Async)
    participant FastAPI as FastAPI (/api/v1/index)
    participant Parser as Parser (PyPDF / python-docx / Text)
    participant Chunker as Recursive Chunker
    participant Embedder as Embedder (Ollama)
    participant VectorStore as VectorStore (FAISS)

    User->>UI_Docs: Upload File with Workspace Tag (e.g., "Legal", "General")
    UI_Docs->>Backend: POST /api/v1/documents?workspace=Legal (multipart/form-data)
    Backend->>Backend: Validate file extension & size limit (10MB)
    Backend->>LocalStorage: Save raw file bytes to storage/uploads/{id}.{ext}
    Backend->>DocRepo: Save document metadata with workspace (status = UPLOADED)
    Backend-->>UI_Docs: Return Document Response (status = UPLOADED)

    Backend->>AiClient: indexDocument(documentId, filename) [@Async Execution]
    AiClient->>DocRepo: Update document status to PROCESSING
    AiClient->>FastAPI: POST /api/v1/index (document_id, filename)

    FastAPI->>Parser: parse_document(storage/uploads/{filename})
    Parser-->>FastAPI: returns pages [{page: N, text: "..."}]
    
    FastAPI->>Chunker: chunk_pages(pages, chunk_size=500, chunk_overlap=50)
    Chunker-->>FastAPI: returns text chunks [{text: "...", page: N}]

    FastAPI->>Embedder: get_embeddings(texts)
    Embedder->>Embedder: Batch HTTP POST to Ollama /api/embeddings (nomic-embed-text)
    Embedder-->>FastAPI: returns vector embeddings list[list[float]]

    FastAPI->>VectorStore: save_index(document_id, embeddings, chunks)
    VectorStore->>VectorStore: L2-normalize vectors with faiss.normalize_L2()
    VectorStore->>VectorStore: Build FAISS IndexFlatIP index
    VectorStore->>VectorStore: Write binary index to storage/vectors/{id}.index
    VectorStore->>VectorStore: Write chunk metadata JSON to storage/vectors/{id}.json
    VectorStore-->>FastAPI: Index saved successfully

    FastAPI-->>AiClient: HTTP 200 {"status": "success", "chunks_count": N}
    AiClient->>DocRepo: Update document status to READY
    
    loop Status Polling Interval (2s)
        UI_Docs->>Backend: GET /api/v1/documents?workspace=Legal
        Backend-->>UI_Docs: Returns document list (status = READY)
        UI_Docs-->>User: UI updates document badge status to READY
    end
```

---

## 2. Batch Structured Entity Extraction Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Web UI
    participant UI_Modal as ExtractionModal (React)
    participant Backend as DocumentController (Spring Boot)
    participant AiClient as HttpAiClient
    participant FastAPI as FastAPI (/api/v1/extract)
    participant Extractor as EntityExtractor (Python)
    participant Ollama as Ollama (/api/chat)
    participant Browser as File System Access API

    User->>UI_Modal: Open "Extract to CSV" in Workspace
    opt Dynamic Schema Auto-Discovery
        User->>UI_Modal: Click "🪄 Auto-Detect Schema from Files"
        UI_Modal->>Backend: POST /api/v1/documents/extract/schema (sampleDocIds)
        Backend->>AiClient: suggestSchema(sampleDocIds)
        AiClient->>FastAPI: POST /api/v1/extract/schema
        FastAPI->>Extractor: suggest_schema(sampleDocIds)
        Extractor->>Ollama: POST /api/chat (format: json, classifier prompt)
        Ollama-->>Extractor: {"document_type": "...", "suggested_fields": [...]}
        Extractor-->>FastAPI-->>AiClient-->>Backend-->>UI_Modal: Suggested schema
        UI_Modal-->>User: Pre-populates column input field
    end

    User->>UI_Modal: Click "Start Extraction"
    UI_Modal->>UI_Modal: Transition to animated gradient progress bar
    UI_Modal->>Backend: POST /api/v1/documents/extract (documentIds, fields)
    Backend->>AiClient: extract(documentIds, fields)
    AiClient->>FastAPI: POST /api/v1/extract
    FastAPI->>Extractor: extract_from_documents(documentIds, fields)

    loop For each Document ID
        Extractor->>Extractor: Load text chunks from storage/vectors/{id}.json
        Extractor->>Ollama: POST /api/chat with field extraction instructions (format: json)
        Ollama-->>Extractor: JSON entity values
        Extractor->>Extractor: Format into row dictionary
    end

    Extractor-->>FastAPI: {"status": "success", "columns": [...], "rows": [...]}
    FastAPI-->>AiClient-->>Backend-->>UI_Modal: Return structured extraction results

    UI_Modal-->>User: Render preview table & file naming field
    User->>UI_Modal: Edit file name and click "Save CSV File"
    UI_Modal->>Browser: window.showSaveFilePicker(suggestedName)
    Browser-->>User: Native Windows "Save As..." dialog opens
    User->>Browser: Select folder destination and confirm save
    Browser->>Browser: Write CSV stream to chosen file
```
