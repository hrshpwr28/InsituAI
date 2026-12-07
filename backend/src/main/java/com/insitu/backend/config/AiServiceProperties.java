package com.insitu.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "insitu.ai")
public record AiServiceProperties(String serviceUrl) {
}
