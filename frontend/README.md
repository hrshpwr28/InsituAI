# InSitu AI Frontend

React 18 and Vite single-page application for the InSitu AI sovereign document workspace.

## Commands

```bash
npm install
npm run dev
npm run build
```

The Vite development server runs on `http://localhost:5173` and proxies `/api` and `/actuator` to the Spring Boot backend at `http://localhost:8080`.

## Views & Core Capabilities

- **Document Library (`LibraryView.jsx`)**:
  - Sovereign **Workspaces / Folders Manager**: Organize files into folders (*e.g., General, Legal, Finance*) with instant pill filtering and workspace creation.
  - Multi-format file uploader with live progress bars.
  - **Batch Entity Extraction Modal (`ExtractionModal.jsx`)**:
    - **"🪄 Auto-Detect Schema from Files"**: Zero-shot AI schema classifier.
    - Quick presets (*Student Undertaking, Fee Receipts, Exam Results, Legal Contracts*).
    - Animated gradient shimmer progress screen and status counter during model inference.
    - Table preview with sticky headers.
    - Interactive **File Name** customizer.
    - Native Windows **"Save As..."** dialog (`window.showSaveFilePicker`) for CSV downloads.
- **Chat Assistant (`ChatView.jsx`)**:
  - Dual **Workspace Selector** and **Document Scope Selector**.
  - Token-by-token SSE streaming response rendering.
  - Page-level source citation tags (`[Page <N>]`).
  - Interactive **Citation Inspector** drawer.
- **Settings (`SettingsView.jsx`)**:
  - Live health monitoring of InSitu AI Backend, FastAPI AI Engine, and local Ollama engine.
  - Model selection and RAG parameter sliders (Temperature, Top-K, Cosine Similarity Threshold).
- **Application Error Boundary (`ErrorBoundary.jsx`)**:
  - Global crash protection preventing raw blank/black screens and providing a clean in-app recovery UI.

The frontend uses CSS custom properties in `src/App.css` for the dark design system and CSS Modules for component-scoped styles.
