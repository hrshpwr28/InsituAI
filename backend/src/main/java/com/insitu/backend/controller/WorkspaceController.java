package com.insitu.backend.controller;

import com.insitu.backend.dto.ApiResponse;
import com.insitu.backend.service.DocumentService;
import com.insitu.backend.util.ApiResponses;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST API for querying knowledge workspaces / folders. */
@RestController
@RequestMapping("/api/v1/workspaces")
public class WorkspaceController {
	private final DocumentService documentService;

	public WorkspaceController(DocumentService documentService) {
		this.documentService = documentService;
	}

	@GetMapping
	public ResponseEntity<ApiResponse<List<String>>> listWorkspaces() {
		return ResponseEntity.ok(ApiResponses.success(documentService.findAllWorkspaces()));
	}
}
