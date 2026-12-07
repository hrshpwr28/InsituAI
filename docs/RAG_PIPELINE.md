# Low-Level Design (LLD) — RAG Pipeline Execution Flow

This document details the exact sequence of operations during a Retrieval-Augmented Generation (RAG) query in **InSitu AI**, matching the execution across `ChatContext.jsx`, `ChatController.java`, `HttpAiClient.java`, `ai/main.py`, `retriever.py`, and `chat.py`.

---

## RAG Streaming Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Web UI
    participant ChatContext as ChatContext (React)
    participant ApiClient as chatApi / fetch
    participant Backend as ChatController (Spring Boot)
    participant AiClient as HttpAiClient
    participant FastAPI as FastAPI (/api/v1/chat)
    participant ChatService as ChatService (Python)
    participant Retriever as Retriever (FAISS + BM25 + Stemmer)
    participant Ollama as Ollama API (/api/chat)

    User->>ChatContext: sendMessage(prompt, documentIds)
    ChatContext->>ChatContext: Create User & Assistant Placeholder Messages in State
    ChatContext->>ApiClient: chatStream(prompt, documentIds, history, temperature, topK, similarityThreshold)
    ApiClient->>Backend: POST /api/v1/chat/stream (JSON)
    Backend->>AiClient: chatStream(request, lineConsumer)
    AiClient->>FastAPI: POST /api/v1/chat (stream: true)
    
    FastAPI->>ChatService: classify_intent(query)
    ChatService-->>FastAPI: returns needs_retrieval (boolean)

    alt needs_retrieval is True AND document_ids is non-empty
        FastAPI->>Retriever: retrieve(query, document_ids, top_k, similarity_threshold)
        Retriever->>Ollama: get_embedding(query) via Embedder
        Ollama-->>Retriever: query_vector (768-dim)
        Retriever->>Retriever: Load FAISS Index (.index) & Chunks (.json) from storage/vectors/
        Retriever->>Retriever: FAISS index.search(query_np, candidate_pool_size)
        Retriever->>Retriever: Filter chunks where score >= similarity_threshold
        Retriever->>Retriever: Tokenize & stem text chunks (tokenize_and_stem)
        Retriever->>Retriever: Compute BM25Okapi scores over stemmed tokens
        Retriever->>Retriever: Apply exact substring & keyword boost
        Retriever->>Retriever: Compute hybrid_score = 0.7 * dense_score + 0.3 * norm_bm25
        Retriever->>Retriever: Sort candidates descending & slice top_k
        Retriever-->>FastAPI: returns retrieved chunks with page metadata
    else Conversational Query or No Documents
        FastAPI->>FastAPI: chunks = []
    end

    FastAPI->>ChatService: generate_response(query, chunks, history, stream=True, temperature)
    ChatService->>ChatService: Assemble System Prompt (Context + Page Citation Rules or General Assistant)
    ChatService->>ChatService: Construct messages = [system, ...history, user]
    
    ChatService-->>FastAPI: yield SSE {"citations": context_chunks}
    FastAPI-->>AiClient: SSE {"citations": [...]}
    AiClient-->>Backend: lineConsumer.accept(line)
    Backend-->>ApiClient: SseEmitter.send(data: {"citations": [...]})
    ApiClient-->>ChatContext: onCitations(citations) -> Updates Citation Badges in UI

    loop Stream Tokens from Ollama
        ChatService->>Ollama: POST /api/chat (stream: true, messages, keep_alive="30m", conditional tools)
        Ollama-->>ChatService: Token Chunks / Tool Calls
        opt Tool Call Triggered by Model (Conversational Mode without document context)
            ChatService->>ChatService: execute_tool(name, arguments)
            Note over ChatService: Content-first search fallback across all workspace files
            ChatService->>Ollama: POST /api/chat with tool response
        end
        ChatService-->>FastAPI: yield SSE {"content": chunk, "done": false}
        FastAPI-->>AiClient: SSE {"content": chunk, "done": false}
        AiClient-->>Backend: lineConsumer.accept(line)
        Backend-->>ApiClient: SseEmitter.send(data: {"content": chunk})
        ApiClient-->>ChatContext: onChunk(chunk) -> Appends Text to Assistant Message
        ChatContext-->>User: Re-renders UI token by token
    end
```

---

## Detailed Pipeline Enhancements

### 1. Intent Classification (`ChatService.classify_intent`)
Located in `ai/services/chat.py`. Evaluates user prompts for conversational intent (*e.g., "hello", "who are you"*) vs. document-seeking queries. Conversational queries bypass vector retrieval to minimize latency.

### 2. Single-Pass Hybrid Retrieval with Stemming (`Retriever.retrieve`)
Located in `ai/services/retriever.py`.
- **Query Embedding**: Converts query into a 768-dimensional vector via `nomic-embed-text` and normalizes using `faiss.normalize_L2()`.
- **Dense Vector Search**: Queries FAISS `IndexFlatIP` across indexed documents. Retrieves an expanded candidate pool (up to 20 candidate chunks) to ensure relevant documents are not pre-filtered before lexical scoring.
- **Morphological Word Stemming (`tokenize_and_stem`)**:
  - Raw BM25 string matching frequently fails on singular/plural variations (*e.g., query "undertakings" vs. document text "undertaking"*).
  - A lightweight rule-based English stemmer reduces plurals (`-s`, `-es`, `-ies`) and verb forms (`-ing`, `-ed`) to common stems.
- **Lexical BM25Okapi Scoring**: Computes BM25 scores over stemmed token sequences.
- **Exact Keyword & Substring Boosting**: Chunks containing the exact query string or high-value keywords receive a relevance boost ($+0.25$).
- **Combined Hybrid Scoring**:
  $$\text{Score}_{\text{combined}} = 0.7 \cdot \text{Score}_{\text{dense}} + 0.3 \cdot \text{Score}_{\text{bm25\_normalized}} + \text{Boost}$$
- **Top-K Slicing**: Chunks are sorted descending by combined score and sliced to `top_k`.

### 3. Agentic Function Calling & Content-First Search (`ChatService.execute_tool`)
Located in `ai/services/chat.py`.
- Supports autonomous tool calling: `get_system_time`, `list_documents`, `search_documents`.
- When asked about library contents (*e.g., "Do we have undertakings?"*), small models often call `list_documents()` and miss documents whose filenames do not contain the keyword.
- The agent loop instructs the model to prioritize `search_documents` and automatically defaults search scope across all uploaded files if no specific `document_ids` are passed.

### 4. Citation Enforcement & SSE Streaming
- Citations are emitted upfront in an SSE event `{"citations": [...]}` allowing the UI to immediately populate source badges.
- Subsequent token chunks `{"content": "..."}` are streamed live as Ollama emits tokens.
- Strict prompt constraints enforce `[Page <N>]` citation tags corresponding to the retrieved context chunks.
