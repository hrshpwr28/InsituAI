package com.insitu.backend.dto.document;

import java.util.List;
import java.util.UUID;

/** Request payload for structured entity extraction across documents. */
public record ExtractRequest(
	List<UUID> documentIds,
	List<String> fields,
	String model
) {}
