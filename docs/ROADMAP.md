# Project Roadmap & Deliverables

## Implemented Core Milestones

### Phase 1: Core System & Infrastructure `[Completed]`
- [x] Spring Boot 3.5 Java backend API layer (Java 24 runtime)
- [x] React SPA frontend with dark/light dynamic theme system and ErrorBoundary
- [x] FastAPI Python AI service setup with shared local storage
- [x] Self-healing development launcher script (`scripts/run_local.ps1`) with automatic Ollama detection

### Phase 2: Ingestion & Document Processing `[Completed]`
- [x] Multi-format document parsing: PDF, DOCX, Markdown, and TXT
- [x] Recursive text chunking with configurable overlap (500 chars / 50 overlap)
- [x] Local text embeddings via `nomic-embed-text`
- [x] FAISS `IndexFlatIP` vector index persistence (`storage/vectors/`)

### Phase 3: Enhanced Hybrid Retrieval & Streaming RAG `[Completed]`
- [x] BM25Okapi sparse keyword re-ranking
- [x] Rule-based English morphological word stemmer (`tokenize_and_stem`) for singular/plural matching
- [x] Weighted hybrid scoring algorithm ($0.7 \times \text{semantic} + 0.3 \times \text{keyword}$) with exact keyword boosting
- [x] SSE streaming chat endpoint with real-time page-level citations
- [x] Interactive Citation Inspector drawer in the UI

### Phase 4: Agentic Capabilities & State Persistence `[Completed]`
- [x] Ollama local function calling loop (time, document discovery, content-first search)
- [x] Intent classification for document context routing vs conversational mode
- [x] Persistent web settings and model selections via `localStorage`
- [x] Configurable RAG parameters (temperature, top-K, similarity threshold)

### Phase 5: Sovereign Workspaces & Batch Entity Extraction `[Completed]`
- [x] Sovereign Workspaces / Knowledge Compartments system for document organization and scoped search
- [x] Zero-shot AI document type classification and dynamic schema auto-discovery (`POST /api/v1/extract/schema`)
- [x] Batch structured entity extraction across workspace files via JSON-mode local inference (`POST /api/v1/extract`)
- [x] Animated gradient progress bar and real-time inference counter
- [x] Interactive data table preview with sticky headers and safe cell stringification
- [x] Custom file naming input and native Windows "Save As..." dialog (`window.showSaveFilePicker`) for CSV downloads

---

## Future Extensibility Roadmap

### Phase 6: Sovereign Native OCR & Chat Experience `[Completed]`
- [x] 100% native offline OCR engine (RapidOCR + PyMuPDF) with zero external C++ binary installers (`tesseract.exe`/`poppler.exe` not required)
- [x] Selective OCR fallback (0ms latency penalty for digital PDFs; automatic in-memory page bitmap rendering for scanned documents)
- [x] Direct image document ingestion (`.png`, `.jpg`, `.jpeg`, `.webp`, `.tiff`, `.bmp`) whitelisted across backend and frontend
- [x] Persistent chat session management with inline renaming in sidebar and chat header
- [x] Low-latency inference optimizations: 30-minute model keep-alive and conditional tool-skipping
- [x] Zero-touch first-time launcher (`scripts/run_local.ps1`) with auto environment creation and model pulling

---

## Future Extensibility Roadmap

### Phase 7: Advanced Retrieval & Enterprise Scale
- [ ] PostgreSQL `pgvector` storage adapter for enterprise multi-user setups
- [ ] Local Cross-encoder re-ranking model (BGE-Reranker ONNX)
- [ ] Table structure recognition (Table-Transformer ONNX) for complex tabular documents

### Phase 8: Multi-Agent Workflows & MCP Support
- [ ] Multi-agent research and multi-document synthesis workflows
- [ ] Model Context Protocol (MCP) server integration for external tool sovereignty
