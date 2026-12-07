package com.insitu.backend.controller;

import com.insitu.backend.dto.ApiResponse;
import com.insitu.backend.dto.HealthResponse;
import com.insitu.backend.service.HealthService;
import com.insitu.backend.util.ApiResponses;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public application health endpoint, distinct from the operational Actuator endpoint. */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {
	private final HealthService healthService;

	public HealthController(HealthService healthService) {
		this.healthService = healthService;
	}

	@GetMapping
	public ResponseEntity<ApiResponse<HealthResponse>> health() {
		return ResponseEntity.ok(ApiResponses.success(healthService.getHealth()));
	}
}
