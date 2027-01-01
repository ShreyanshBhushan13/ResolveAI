package com.resolveai.service;

import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory per-account and per-IP login rate limiter with a short lockout backoff.
 */
@Service
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 5;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final Duration LOCKOUT = Duration.ofMinutes(5);

    private static final class AttemptState {
        int failures;
        Instant windowStart;
        Instant lockedUntil;

        AttemptState(Instant now) {
            this.failures = 0;
            this.windowStart = now;
        }
    }

    public static class LoginThrottledException extends RuntimeException {
        private final long retryAfterSeconds;

        public LoginThrottledException(String message, long retryAfterSeconds) {
            super(message);
            this.retryAfterSeconds = Math.max(1, retryAfterSeconds);
        }

        public long getRetryAfterSeconds() {
            return retryAfterSeconds;
        }
    }

    private final Map<String, AttemptState> byEmail = new ConcurrentHashMap<>();
    private final Map<String, AttemptState> byIp = new ConcurrentHashMap<>();
    private final MeterRegistry meterRegistry;

    public LoginAttemptService(ObjectProvider<MeterRegistry> meterRegistryProvider) {
        this.meterRegistry = meterRegistryProvider.getIfAvailable();
    }

    public void checkAllowed(String email, String ip) {
        Instant now = Instant.now();
        checkKey(byEmail, normalize(email), now);
        checkKey(byIp, normalize(ip), now);
    }

    public void recordFailure(String email, String ip) {
        Instant now = Instant.now();
        recordKeyFailure(byEmail, normalize(email), now);
        recordKeyFailure(byIp, normalize(ip), now);
    }

    public void recordSuccess(String email, String ip) {
        byEmail.remove(normalize(email));
        byIp.remove(normalize(ip));
    }

    public void clearAll() {
        byEmail.clear();
        byIp.clear();
    }

    private void checkKey(Map<String, AttemptState> map, String key, Instant now) {
        if (key.isEmpty()) return;
        AttemptState state = map.get(key);
        if (state == null) return;

        synchronized (state) {
            if (state.lockedUntil != null && state.lockedUntil.isAfter(now)) {
                long retryAfter = Duration.between(now, state.lockedUntil).getSeconds() + 1;
                if (meterRegistry != null) {
                    meterRegistry.counter("resolveai.auth.login.throttled").increment();
                }
                throw new LoginThrottledException(
                        "Too many failed login attempts. Please try again in " + retryAfter + " seconds.",
                        retryAfter
                );
            }
            if (state.lockedUntil != null && !state.lockedUntil.isAfter(now)) {
                map.remove(key);
            }
        }
    }

    private void recordKeyFailure(Map<String, AttemptState> map, String key, Instant now) {
        if (key.isEmpty()) return;
        AttemptState state = map.computeIfAbsent(key, k -> new AttemptState(now));
        synchronized (state) {
            if (state.windowStart.plus(WINDOW).isBefore(now)) {
                state.failures = 0;
                state.windowStart = now;
                state.lockedUntil = null;
            }
            state.failures++;
            if (state.failures >= MAX_ATTEMPTS) {
                state.lockedUntil = now.plus(LOCKOUT);
            }
        }
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }
}
