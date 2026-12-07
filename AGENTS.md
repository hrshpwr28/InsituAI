# InSitu AI

InSitu AI is a sovereign, local-first AI document intelligence platform.

The project emphasizes software engineering quality over being a simple AI demo.

Goals:

- Clean architecture & modular design
- 100% Sovereign local execution (zero cloud AI API dependencies)
- Sovereign Workspaces & Knowledge Compartments
- 100% Native Offline OCR (RapidOCR + PyMuPDF) with zero external C++ binary installers
- Hybrid Retrieval-Augmented Generation (FAISS + BM25 with morphological stemming)
- Zero-Shot Dynamic Schema Discovery & Batch Structured Entity Extraction
- Native Windows Save As / CSV spreadsheet export
- Persistent chat session management with inline renaming
- Agentic tool calling & function execution
- Robust state persistence & fault-tolerant error boundaries

## General Guidelines

- Prefer readability over cleverness.
- Follow SOLID design principles and clean architecture.
- Keep business orchestration (Java Spring Boot) decoupled from AI execution algorithms (Python FastAPI).
- Keep inference and vector data strictly local to the user's filesystem (`storage/`).
- Use dependency injection and explicit interfaces (`AiClient`).
- Avoid unnecessary abstractions.
- Keep files focused on a single responsibility.
- Write unit and integration tests when appropriate.
- Prefer incremental, validated changes over large unverified rewrites.

## Before Implementing

For non-trivial features:

1. Explain the proposed design and user workflow.
2. Identify architectural and performance trade-offs.
3. List files that will be modified or added across frontend, backend, and AI tiers.
4. Verify local compatibility with Ollama (`qwen2.5:3b`, `nomic-embed-text`) and offline execution constraints.
