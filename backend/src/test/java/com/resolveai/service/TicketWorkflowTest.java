package com.resolveai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.resolveai.repository.TicketRepository;
import com.resolveai.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class TicketWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void ensureDemoAccounts() {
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

    private String login(String email) throws Exception {
        String res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("email", email, "password", "password123"))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(res).get("token").asText();
    }

    @Test
    void userCanCreateAutoTriagedTicketAndCannotModifyOthersTickets() throws Exception {
        String userToken = login("user@resolveai.io");

        String createRes = mockMvc.perform(post("/api/tickets")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "VPN keeps dropping on Windows",
                                "description", "WireGuard tunnel disconnects every 5 minutes with DNS timeout."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.category").value("NETWORK"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andReturn().getResponse().getContentAsString();

        Long createdId = objectMapper.readTree(createRes).get("id").asLong();

        // User cannot update triage fields
        mockMvc.perform(patch("/api/tickets/" + createdId)
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "RESOLVED"))))
                .andExpect(status().isForbidden());

        // User cannot resolve someone else's ticket (#4 belongs to Admin)
        mockMvc.perform(post("/api/tickets/4/resolve")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // Clean up temporary test ticket
        ticketRepository.deleteById(createdId);
    }

    @Test
    void invalidTicketCreationReturnsBadRequest() throws Exception {
        String userToken = login("user@resolveai.io");

        mockMvc.perform(post("/api/tickets")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "ab", "description", "short"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void ownerCanCommentAndReopenWhileInvalidAssigneeIsRejected() throws Exception {
        String userToken = login("user@resolveai.io");
        String agentToken = login("agent@resolveai.io");
        Long customerId = userRepository.findByEmail("user@resolveai.io").orElseThrow().getId();

        String createRes = mockMvc.perform(post("/api/tickets")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Email sync fails on Outlook",
                                "description", "Outlook stops syncing inbox messages after VPN reconnects."))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        Long ticketId = objectMapper.readTree(createRes).get("id").asLong();

        // Reject assigning a ticket to a non-agent USER
        mockMvc.perform(patch("/api/tickets/" + ticketId)
                        .header("Authorization", "Bearer " + agentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("assignedToId", customerId))))
                .andExpect(status().isBadRequest());

        // Agent resolves ticket, then owner adds a comment and reopens it
        mockMvc.perform(post("/api/tickets/" + ticketId + "/resolve")
                        .header("Authorization", "Bearer " + agentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        mockMvc.perform(post("/api/tickets/" + ticketId + "/comments")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("content", "Still seeing the issue.", "aiAssisted", false))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/tickets/" + ticketId + "/reopen")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"));

        // Verify DB-level pagination & filtering
        mockMvc.perform(get("/api/tickets/paged?page=0&size=2&status=OPEN&q=Outlook")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.items[0].id").value(ticketId));

        ticketRepository.deleteById(ticketId);
    }
}
