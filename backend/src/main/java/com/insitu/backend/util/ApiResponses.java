package com.insitu.backend.util;

import com.insitu.backend.dto.ApiResponse;
import java.time.Instant;

/** Factory methods for successful standard API response envelopes. */
public final class ApiResponses {
	private ApiResponses() {}

	public static <T> ApiResponse<T> success(T data) {
		return new ApiResponse<>(true, data, null, Instant.now());
	}
}
