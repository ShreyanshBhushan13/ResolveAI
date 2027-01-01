package com.resolveai.service;

import com.resolveai.dto.AuthDtos.*;
import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.resolveai.repository.UserRepository;
import com.resolveai.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LoginAttemptService loginAttemptService;
    private final org.springframework.web.client.RestClient restClient;
    private final String googleClientId;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            LoginAttemptService loginAttemptService,
            org.springframework.web.client.RestClient.Builder restClientBuilder,
            @org.springframework.beans.factory.annotation.Value("${resolveai.google.client-id:}") String googleClientId) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.loginAttemptService = loginAttemptService;
        this.restClient = restClientBuilder.baseUrl("https://oauth2.googleapis.com").build();
        this.googleClientId = googleClientId;
    }

    public AuthResponse register(RegisterRequest req) {
        throw new SecurityException("Self-registration is disabled. Please ask an Admin to grant you access.");
    }

    public AuthResponse login(LoginRequest req) {
        return login(req, "unknown");
    }

    public AuthResponse login(LoginRequest req, String clientIp) {
        String normalizedEmail = req.email().toLowerCase().trim();
        loginAttemptService.checkAllowed(normalizedEmail, clientIp);

        User user = userRepository.findByEmail(normalizedEmail).orElse(null);
        if (user == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            loginAttemptService.recordFailure(normalizedEmail, clientIp);
            throw new IllegalArgumentException("Invalid email or password.");
        }
        if (!user.isActive()) {
            throw new SecurityException("Your account is pending Admin approval or has been revoked.");
        }

        loginAttemptService.recordSuccess(normalizedEmail, clientIp);
        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        return new AuthResponse(token, toUserInfo(user));
    }

    public AuthResponse googleLogin(String idToken) {
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new IllegalStateException("Google Sign-In is not configured (GOOGLE_CLIENT_ID missing).");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new IllegalArgumentException("Missing Google ID token.");
        }

        com.fasterxml.jackson.databind.JsonNode info = restClient.get()
                .uri("/tokeninfo?id_token={token}", idToken)
                .retrieve()
                .body(com.fasterxml.jackson.databind.JsonNode.class);

        if (info == null || !info.has("email") || !info.path("email_verified").asBoolean(false)) {
            throw new IllegalArgumentException("Invalid or unverified Google account.");
        }

        if (!googleClientId.equals(info.path("aud").asText(""))) {
            throw new SecurityException("Google token audience mismatch.");
        }

        String email = info.get("email").asText().toLowerCase().trim();
        String name = info.has("name") ? info.get("name").asText() : email.split("@")[0];

        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing == null) {
            throw new SecurityException("Access not granted for " + email + ". Ask an Admin to add your email first.");
        }

        if (!existing.isActive()) {
            throw new SecurityException("Your access for " + email + " has been revoked by an Admin.");
        }

        String token = jwtService.generateToken(existing.getEmail(), existing.getRole());
        return new AuthResponse(token, toUserInfo(existing));
    }

    public UserInfo toUserInfo(User user) {
        return new UserInfo(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
