package com.insitu.backend.client.ai;

import com.insitu.backend.dto.chat.ChatRequest;
import com.insitu.backend.dto.chat.ChatResponse;

import java.util.UUID;
import java.util.function.Consumer;

/**
 * Boundary for the top-level AI module. Implementations such as local or Ollama clients belong in
 * future work and must not leak AI-provider concerns into the backend domain.
 */
public interface AiClient {

	void indexDocument(UUID documentId, String filename);

	void deleteDocumentIndex(UUID documentId);

	ChatResponse chat(ChatRequest request);

	void chatStream(ChatRequest request, Consumer<String> chunkConsumer);

	java.util.List<String> getModels();

	java.util.Map<String, Object> extract(java.util.List<UUID> documentIds, java.util.List<String> fields, String model);

	java.util.Map<String, Object> suggestSchema(java.util.List<UUID> documentIds, String model);
}
