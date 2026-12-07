# InSitu AI Backend

The InSitu AI backend is a high-performance Spring Boot REST API built with Java 24. It owns API gateway routing, file validation, storage orchestration, and outbound client communication. AI inference remains strictly outside this module in the Python AI Service.

## Architecture & Package Structure

Base package: `com.insitu.backend`

- `config`: Configuration properties (`AiServiceProperties`, `DocumentStorageProperties`), infrastructure beans, and HTTP client factory settings.
- `controller`:
  - `DocumentController`: Uploads, lists, and deletes documents; proxies structured extraction endpoints (`/extract`, `/extract/schema`).
  - `WorkspaceController`: Provides workspace/folder management.
  - `ChatController`: Manages synchronous and SSE streaming chat endpoints (`/api/v1/chat`, `/api/v1/chat/stream`).
  - `HealthController`: Exposes API health status.
- `service`:
  - `DocumentService`: Coordinates document lifecycle, workspace filtering, metadata updates, and extraction dispatch.
  - `StorageService`: Manages atomic filesystem operations in `storage/uploads/`.
- `repository`:
  - `InMemoryDocumentRepository`: Thread-safe metadata repository with automatic JSON persistence to `storage/documents.json`.
- `domain`: Core domain models (`Document`, `DocumentStatus`).
- `dto`: Immutable API request and response records (`DocumentResponse`, `ExtractRequest`, `ChatRequest`, `ChatResponse`).
- `mapper`: Domain-to-DTO mappers (`DocumentMapper`).
- `exception`: Centralized API exception handler and domain exceptions (`DocumentNotFoundException`, `DocumentStorageException`).
- `validation`: Multipart file extension and size validation.
- `client.ai`:
  - `AiClient`: Interface defining outbound AI service contracts (`indexDocument`, `chat`, `chatStream`, `extract`, `suggestSchema`, `deleteDocumentIndex`).
  - `HttpAiClient`: Outbound `RestClient` implementation featuring a 5-minute read timeout (`Duration.ofMinutes(5)`) for heavy LLM inference batches.

## Commands

Run from this directory with a Java 24 Maven runtime:

```bash
mvn compile
mvn test
mvn spring-boot:run
```

API endpoints are exposed under `/api/v1/`. Operational Actuator endpoints are available under `/actuator`.
