package com.resolveai.controller;

import com.resolveai.service.LoginAttemptService.LoginThrottledException;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;
import java.util.UUID;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final MeterRegistry meterRegistry;

    public GlobalExceptionHandler(ObjectProvider<MeterRegistry> meterRegistryProvider) {
        this.meterRegistry = meterRegistryProvider.getIfAvailable();
    }

    private String currentRequestId() {
        String id = MDC.get("requestId");
        return (id != null && !id.isBlank()) ? id : UUID.randomUUID().toString().substring(0, 8);
    }

    private void recordErrorMetric(HttpStatus status) {
        if (meterRegistry != null) {
            meterRegistry.counter("resolveai.api.errors", "status", String.valueOf(status.value())).increment();
        }
    }

    @ExceptionHandler(LoginThrottledException.class)
    public ResponseEntity<Map<String, String>> handleThrottled(LoginThrottledException ex) {
        String requestId = currentRequestId();
        recordErrorMetric(HttpStatus.TOO_MANY_REQUESTS);
        log.warn("Login throttled [requestId={}]: {}", requestId, ex.getMessage());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSeconds()))
                .body(Map.of("error", ex.getMessage(), "requestId", requestId));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(IllegalArgumentException ex) {
        recordErrorMetric(HttpStatus.BAD_REQUEST);
        return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<Map<String, String>> handleForbidden(SecurityException ex) {
        recordErrorMetric(HttpStatus.FORBIDDEN);
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleIllegalState(IllegalStateException ex) {
        String requestId = currentRequestId();
        recordErrorMetric(HttpStatus.SERVICE_UNAVAILABLE);
        log.error("Service unavailable [requestId={}]: {}", requestId, ex.getMessage(), ex);
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "AI or vector service is currently unavailable.", "requestId", requestId));
    }

    @ExceptionHandler(RestClientResponseException.class)
    public ResponseEntity<Map<String, String>> handleUpstream(RestClientResponseException ex) {
        String requestId = currentRequestId();
        recordErrorMetric(HttpStatus.BAD_GATEWAY);
        log.error("Upstream AI/DB error [requestId={}, status={}]: {}",
                requestId, ex.getStatusCode(), ex.getResponseBodyAsString());
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of("error", "Upstream AI service returned an error. Please try again.", "requestId", requestId));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        recordErrorMetric(HttpStatus.BAD_REQUEST);
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .findFirst()
                .orElse("Validation failed");
        return ResponseEntity.badRequest().body(Map.of("error", msg));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleConflict(DataIntegrityViolationException ex) {
        String requestId = currentRequestId();
        recordErrorMetric(HttpStatus.CONFLICT);
        log.warn("Data integrity conflict [requestId={}]: {}", requestId, ex.getMostSpecificCause().getMessage());
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "This record is linked to existing tickets or replies.", "requestId", requestId));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleGeneric(Exception ex) {
        String requestId = currentRequestId();
        recordErrorMetric(HttpStatus.INTERNAL_SERVER_ERROR);
        log.error("Unhandled server error [requestId={}]", requestId, ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "An unexpected server error occurred.", "requestId", requestId));
    }
}
