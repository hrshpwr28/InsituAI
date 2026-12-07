package com.insitu.backend.service;

import com.insitu.backend.domain.document.Document;
import com.insitu.backend.domain.document.DocumentStatus;
import com.insitu.backend.exception.DocumentNotFoundException;
import com.insitu.backend.exception.DocumentStorageException;
import com.insitu.backend.client.ai.AiClient;
import com.insitu.backend.repository.DocumentRepository;
import com.insitu.backend.validation.document.DocumentUploadValidator;
import com.insitu.backend.validation.document.ValidatedDocumentUpload;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Coordinates document metadata, temporary storage, and lifecycle operations.
 */
@Service
public class DocumentService {
	private static final Logger LOGGER = LoggerFactory.getLogger(DocumentService.class);

	private final DocumentRepository documentRepository;
	private final StorageService storageService;
	private final DocumentUploadValidator uploadValidator;
	private final Clock clock;
	private final AiClient aiClient;

	public DocumentService(DocumentRepository documentRepository, StorageService storageService,
						   DocumentUploadValidator uploadValidator, Clock clock, AiClient aiClient) {
		this.documentRepository = documentRepository;
		this.storageService = storageService;
		this.uploadValidator = uploadValidator;
		this.clock = clock;
		this.aiClient = aiClient;
	}

	public Document upload(MultipartFile file) {
		return upload(file, "General");
	}

	public Document upload(MultipartFile file, String workspace) {
		ValidatedDocumentUpload upload = uploadValidator.validate(file);
		UUID documentId = UUID.randomUUID();
		StoredFile storedFile = store(documentId, upload, file);
		String targetWorkspace = (workspace != null && !workspace.trim().isEmpty()) ? workspace.trim() : "General";
		Document document = new Document(documentId, storedFile.filename(), upload.originalFilename(),
			upload.contentType(), storedFile.sizeBytes(), Instant.now(clock), DocumentStatus.UPLOADED,
			storedFile.checksum(), null, Map.of("workspace", targetWorkspace));

		try {
			Document savedDocument = documentRepository.save(document);
			LOGGER.info(
				"Document uploaded: documentId={}, originalFilename={}, contentType={}, sizeBytes={}, workspace={}, status={}",
				savedDocument.id(), savedDocument.originalFilename(), savedDocument.contentType(),
				savedDocument.sizeBytes(), targetWorkspace, savedDocument.status());

			aiClient.indexDocument(savedDocument.id(), savedDocument.filename());
			return savedDocument;
		} catch (RuntimeException exception) {
			deleteStoredFileAfterFailedPersistence(storedFile.filename());
			throw exception;
		}
	}

	public List<Document> findAll() {
		return findAll(null);
	}

	public List<Document> findAll(String workspace) {
		return documentRepository.findAll()
			.stream()
			.filter(doc -> {
				if (workspace == null || workspace.trim().isEmpty() || workspace.equalsIgnoreCase("All")) {
					return true;
				}
				String docWs = doc.metadata() != null ? doc.metadata().getOrDefault("workspace", "General") : "General";
				return docWs.equalsIgnoreCase(workspace.trim());
			})
			.sorted(Comparator.comparing(Document::uploadedAt).reversed())
			.toList();
	}

	public List<String> findAllWorkspaces() {
		java.util.Set<String> set = new java.util.TreeSet<>(String.CASE_INSENSITIVE_ORDER);
		set.add("General");
		for (Document doc : documentRepository.findAll()) {
			if (doc.metadata() != null && doc.metadata().containsKey("workspace")) {
				String ws = doc.metadata().get("workspace");
				if (ws != null && !ws.trim().isEmpty()) {
					set.add(ws.trim());
				}
			}
		}
		return new java.util.ArrayList<>(set);
	}

	public Map<String, Object> extract(List<UUID> documentIds, List<String> fields, String model) {
		if (documentIds == null || documentIds.isEmpty()) {
			return Map.of("status", "empty", "rows", List.of(), "columns", List.of());
		}
		return aiClient.extract(documentIds, fields, model);
	}

	public Map<String, Object> suggestSchema(List<UUID> documentIds, String model) {
		if (documentIds == null || documentIds.isEmpty()) {
			return Map.of("document_type", "Unknown", "suggested_fields", List.of());
		}
		return aiClient.suggestSchema(documentIds, model);
	}

	public Document findById(UUID documentId) {
		return documentRepository.findById(documentId).orElseThrow(() -> new DocumentNotFoundException(documentId));
	}

	public Document delete(UUID documentId) {
		Document document = findById(documentId);
		try {
			storageService.delete(document.filename());
		} catch (IOException exception) {
			throw new DocumentStorageException("Unable to remove the document from temporary storage", exception);
		}
		aiClient.deleteDocumentIndex(documentId);
		return documentRepository.deleteById(documentId).orElseThrow(() -> new DocumentNotFoundException(documentId));
	}

	private StoredFile store(UUID documentId, ValidatedDocumentUpload upload, MultipartFile file) {
		try {
			return storageService.store(documentId, upload.extension(), file.getInputStream());
		} catch (IOException exception) {
			throw new DocumentStorageException("Unable to store the uploaded document", exception);
		}
	}

	private void deleteStoredFileAfterFailedPersistence(String filename) {
		try {
			storageService.delete(filename);
		} catch (IOException cleanupException) {
			LOGGER.warn("Could not clean up temporary document storage after persistence failure", cleanupException);
		}
	}
}
