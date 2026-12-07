# InSitu AI - Sovereign Local Document Intelligence Platform

[![Java 24](https://img.shields.io/badge/Java-24-orange.svg?style=flat-square&logo=openjdk)](https://openjdk.org/)
[![Spring Boot 3.5](https://img.shields.io/badge/Spring_Boot-3.5.0-6DB33F.svg?style=flat-square&logo=springboot)](https://spring.io/projects/spring-boot)
[![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB.svg?style=flat-square&logo=python)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18-61DAFB.svg?style=flat-square&logo=react)](https://react.dev/)
[![FAISS](https://img.shields.io/badge/Vector_DB-FAISS-00599C.svg?style=flat-square)](https://github.com/facebookresearch/faiss)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=flat-square)](LICENSE)

**InSitu AI** is a sovereign, local-first AI document intelligence platform capable of ingesting multi-format files, organizing documents into knowledge compartments (workspaces), executing precision hybrid search (BM25 + FAISS with morphological stemming), extracting structured data into CSV spreadsheets via zero-shot schema auto-detection, and delivering grounded streaming answers with exact citations — running **100% locally** with zero external cloud AI dependencies.

Designed with clean architecture principles, InSitu AI strictly decouples presentation, business orchestration, vector search, and local LLM execution into modular services.

---

## Architecture Overview

### System Topology & Component Interactions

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
        Ollama["Ollama Local Engine<br/>(qwen2.5:3b & nomic-embed-text)"]
    end

    ReactUI <-->|HTTP REST & SSE Stream| SpringBoot
    SpringBoot <-->|Async REST HTTP| FastAPI
    SpringBoot -->|Raw File Storage| LocalStorage
    FastAPI -->|Extract Raw Files| LocalStorage
    FastAPI <-->|Dense Search| FAISS
    FastAPI <-->|Keyword Search| BM25
    FastAPI <-->|Embeddings, Extraction & Chat| Ollama
```

### Core Architectural Layers
1. **Frontend (React 18 + Vite)**: Modern responsive dark-themed workspace with document library management, sovereign workspace filters, live token streaming dialogue, citation inspection drawer, batch structured entity extraction modal with custom file naming, and Windows native "Save As..." dialog.
2. **Backend Gateway (Spring Boot 3.5 / Java 24)**: Manages REST APIs, document lifecycle, workspace partitioning, multipart upload validation, metadata persistence, SSE streaming proxying, and outbound HTTP client timeouts.
3. **AI Engine (Python 3.11 FastAPI)**: Handles multi-format document parsing (PDF, DOCX, TXT, MD), recursive text chunking, FAISS vector indexing, BM25Okapi keyword search with token stemming, zero-shot schema discovery, batch structured entity extraction, and function tool execution.
4. **Local LLM Engine (Ollama)**: Local inference engine executing `qwen2.5:3b` for language generation and entity extraction, and `nomic-embed-text` for dense vector embeddings.

---

## Key Features

- **100% Sovereign & Local-First**: Zero cloud telemetry, zero external API keys. All documents, embeddings, and chat histories remain strictly on the local machine.
- **Native Offline OCR & Selective Fallback**: Integrated pure-Python & ONNX-backed OCR engine (RapidOCR + PyMuPDF) supporting scanned PDFs and image files (`.png`, `.jpg`, `.jpeg`, `.webp`, `.tiff`, `.bmp`) with zero external C++ binary installers (`tesseract.exe`/`poppler.exe` not required). Employs selective fallback: 0ms overhead on digital PDFs, activating in-memory page bitmap rendering only when text layers are absent.
- **Sovereign Workspaces & Folders**: Organize internal documents into scoped compartments (*e.g., General, Legal, Finance, Students*). Queries and extractions can be scoped to specific workspaces.
- **Zero-Shot Dynamic Schema Discovery**: Automatically inspects sample files in a workspace, classifies the document type (*e.g., Anti-Ragging Undertaking, Fee Receipt, Exam Results, Contract*), and suggests optimal spreadsheet column headers.
- **Batch Structured Entity Extraction & CSV Export**: Extracts tabular entities across batch documents using JSON-mode local LLM inference. Features an animated gradient progress bar, live table preview, custom filename editing, and native Windows "Save As..." dialog (`window.showSaveFilePicker`).
- **Interactive Chat Session Management**: Persistent chat conversations with inline sidebar and header renaming, custom thread naming, and thread deletion synced across browser sessions via `localStorage`.
- **Low-Latency Inference & 30-Minute Model Keep-Alive**: Prevents cold-start delays by retaining models in RAM/VRAM for 30 minutes of inactivity and conditionally bypassing tool evaluation overhead when document chunks are present.
- **Enhanced Hybrid Retrieval (FAISS + BM25 + Stemming)**: Combines dense vector similarity (`IndexFlatIP`) with sparse keyword matching (`BM25Okapi`) with morphological word stemming so variations like *undertaking* $\leftrightarrow$ *undertakings* match accurately.
- **Zero-Touch Local Launcher**: `run_local.ps1` handles automatic environment bootstrapping, missing Ollama model pulling, Conda/venv dependency installation, and service startup for first-time users.
- **Streaming RAG & Exact Citations**: Server-Sent Events (SSE) token streaming with immediate page-level source citation tags (`[Page <N>]`) and interactive Citation Inspector panel.
- **State & Model Persistence**: Automatically persists active model choices, temperature, top-K search range, and similarity thresholds in `localStorage` across page refreshes.
- **Agentic Function Calling**: Autonomous tool execution loop supporting system clock queries, library discovery, and document search.

---

## Tech Stack

| Tier | Component | Technologies |
| :--- | :--- | :--- |
| **Frontend** | Web Workspace | React 18, Vite, Lucide Icons, Custom CSS, ErrorBoundary |
| **Backend API** | Gateway & Storage | Java 24, Spring Boot 3.5, RestClient, SseEmitter |
| **AI Engine** | Parsing & Search | Python 3.11, FastAPI, FAISS, rank_bm25, RapidOCR, PyMuPDF, PyPDF, python-docx, Httpx |
| **Inference** | Local AI Engine | Ollama (`qwen2.5:3b`, `nomic-embed-text`) |
| **Storage** | Local Filesystem | `storage/uploads/`, `storage/vectors/`, `storage/documents.json` |

---

## Getting Started

### Prerequisites

1. **Java 24 JDK** & **Maven 3.9+**
2. **Python 3.11+** (Conda environment: `insitu-ai` recommended)
3. **Node.js 20+** & **npm**
4. **Ollama** installed locally with required models:
   ```bash
   ollama pull qwen2.5:3b
   ollama pull nomic-embed-text
   ```

### Quick Start via Automated Launcher (Recommended)

Run the self-healing development launcher from the project root:

```powershell
# Windows PowerShell
powershell -ExecutionPolicy Bypass -File .\scripts\run_local.ps1
```

The script automatically:
1. Detects and launches the **Ollama** engine on `http://localhost:11434` if not already running.
2. Starts the **Python AI Service** on `http://localhost:8000` (`uvicorn main:app`).
3. Starts the **Spring Boot Backend** on `http://localhost:8080` (`mvn spring-boot:run`).
4. Starts the **React Web UI** on `http://localhost:5173` (`npm run dev`).

Access the platform at: **`http://localhost:5173`**

---

### Manual Service Startup

#### 1. Start Ollama Engine
```bash
ollama serve
```

#### 2. Start Python AI Service
```bash
cd ai
conda run -n insitu-ai uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

#### 3. Start Spring Boot Backend
```bash
cd backend
mvn spring-boot:run
```

#### 4. Start React Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## Documentation Sitemap

| Document | Description |
| :--- | :--- |
| 🏗️ [**High-Level Architecture**](docs/ARCHITECTURE.md) | Architectural layers, system topology, and HLD diagram |
| ⚡ [**RAG Pipeline LLD**](docs/RAG_PIPELINE.md) | Low-level design, sequence diagram, intent routing, and hybrid scoring math |
| 🧩 [**Component Architecture**](docs/COMPONENT_DESIGN.md) | Subsystem breakdowns across Frontend, Backend, and AI Engine |
| 🔄 [**Ingestion & Data Flow**](docs/DATA_FLOW.md) | Step-by-step document parsing, chunking, and FAISS indexing flow |
| 🐳 [**Docker Deployment Guide**](docs/DOCKER.md) | Multi-container setup, image tags, volume sharing, and Ollama config |
| 🎯 [**Project Vision**](docs/PROJECT_VISION.md) | Objectives, clean architecture principles, and technology stack |
| 🗺️ [**Roadmap**](docs/ROADMAP.md) | Completed deliverables and future extensibility phases |

---

## License

This project is licensed under the [Apache License 2.0](LICENSE).
