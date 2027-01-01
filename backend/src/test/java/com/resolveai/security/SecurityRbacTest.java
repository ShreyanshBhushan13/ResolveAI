package com.resolveai.security;

import com.resolveai.dto.AuthDtos.RegisterRequest;
import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class SecurityRbacTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private com.resolveai.repository.UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private com.resolveai.service.LoginAttemptService loginAttemptService;

    @BeforeEach
    void ensureDemoAccounts() {
        loginAttemptService.clearAll();
        ensureUser("Aarav Mehta", "admin@resolveai.io", Role.ADMIN);
        ensureUser("Priya Sharma", "agent@resolveai.io", Role.AGENT);
        ensureUser("Rohan Verma", "user@resolveai.io", Role.USER);
    }

    private void ensureUser(String name, String email, Role role) {
        userRepository.findByEmail(email).ifPresentOrElse(
                u -> {
                    if (!u.isActive() || u.getRole() != role) {
                        u.setActive(true);
                        u.setRole(role);
                        userRepository.save(u);
                    }
                },
                () -> userRepository.save(new User(name, email, passwordEncoder.encode("password123"), role))
        );
    }

    private String loginAndGetToken(String email) throws Exception {
        String body = objectMapper.writeValueAsString(
                java.util.Map.of("email", email, "password", "password123")
        );
        String res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(res).get("token").asText();
    }

    @Test
    void unauthenticatedRequestsAreBlocked() throws Exception {
        mockMvc.perform(get("/api/tickets"))
                .andExpect(status().isForbidden());
    }

    @Test
    void userCannotAccessStaffEndpointsOrOtherUsersTickets() throws Exception {
        String userToken = loginAndGetToken("user@resolveai.io");

        // User cannot view agent roster
        mockMvc.perform(get("/api/users/agents")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // User cannot summarize threads
        mockMvc.perform(post("/api/tickets/1/summarize")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // User cannot view Ticket #4 (created by Admin Aarav Mehta)
        mockMvc.perform(get("/api/tickets/4")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void agentCanViewAllTicketsButCannotDeleteKnowledgeDocs() throws Exception {
        String agentToken = loginAndGetToken("agent@resolveai.io");

        mockMvc.perform(get("/api/tickets/4")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/knowledge/documents/999")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanManageUsers() throws Exception {
        String adminToken = loginAndGetToken("admin@resolveai.io");
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Create, revoke (blocks login), restore, and delete a temporary user
        String tempEmail = "temp-" + System.currentTimeMillis() + "@resolveai.io";
        String createRes = mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new RegisterRequest("Temp Agent", tempEmail, "password123", Role.AGENT))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        Long tempId = objectMapper.readTree(createRes).get("id").asLong();

        mockMvc.perform(patch("/api/admin/users/" + tempId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());

        // Disabled account cannot log in
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + tempEmail + "\",\"password\":\"password123\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/admin/users/" + tempId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/admin/users/" + tempId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void selfRegistrationIsDisabledForNonAdmins() throws Exception {
        String uniqueEmail = "newuser-" + System.currentTimeMillis() + "@test.io";
        RegisterRequest req = new RegisterRequest("Test User", uniqueEmail, "password123", Role.ADMIN);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());
    }

    @Test
    void repeatedFailedLoginsAreThrottledWith429AndHealthHasRequestId() throws Exception {
        String badBody = objectMapper.writeValueAsString(
                java.util.Map.of("email", "user@resolveai.io", "password", "wrong-pass")
        );

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .header("X-Forwarded-For", "203.0.113.10")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(badBody))
                    .andExpect(status().isBadRequest());
        }

        // 6th attempt is throttled with 429 + Retry-After
        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", "203.0.113.10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.requestId").exists());

        // Actuator health & X-Request-Id correlation header are available
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Request-Id"));
    }
}
