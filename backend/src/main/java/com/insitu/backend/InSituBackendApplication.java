package com.insitu.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableAsync;

/** Entry point for the InSitu AI backend application. */
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableAsync
public class InSituBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(InSituBackendApplication.class, args);
	}
}
