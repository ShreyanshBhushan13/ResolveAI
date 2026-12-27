package com.resolveai.controller;

import com.resolveai.dto.RagDtos.DraftReplyResponse;
import com.resolveai.dto.TicketDtos.*;
import com.resolveai.model.Role;
import com.resolveai.model.Ticket;
import com.resolveai.model.TicketCategory;
import com.resolveai.model.TicketPriority;
import com.resolveai.model.TicketStatus;
import com.resolveai.model.User;
import com.resolveai.service.RagService;
import com.resolveai.service.TicketService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class TicketController {

    private final TicketService ticketService;
    private final RagService ragService;
    private final com.resolveai.repository.UserRepository userRepository;

    public TicketController(
            TicketService ticketService,
            RagService ragService,
            com.resolveai.repository.UserRepository userRepository) {
        this.ticketService = ticketService;
        this.ragService = ragService;
        this.userRepository = userRepository;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok", "service", "resolveai-backend");
    }

    @GetMapping("/tickets")
    public List<TicketResponse> list(@AuthenticationPrincipal User user) {
        return ticketService.listTickets(user);
    }

    @GetMapping("/tickets/paged")
    public PagedTicketResponse listPaged(
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) TicketPriority priority,
            @RequestParam(required = false) TicketCategory category,
            @RequestParam(required = false) Boolean assignedToMe,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal User user) {
        return ticketService.listTicketsPaged(user, status, priority, category, assignedToMe, q, page, size);
    }

    @GetMapping("/tickets/stats")
    public TicketStatsResponse stats(@AuthenticationPrincipal User user) {
        return ticketService.getStats(user);
    }

    @GetMapping("/tickets/{id}")
    public TicketResponse getOne(@PathVariable Long id, @AuthenticationPrincipal User user) {
        return ticketService.getTicket(id, user);
    }

    @PostMapping("/tickets")
    public TicketResponse create(@Valid @RequestBody CreateTicketRequest req, @AuthenticationPrincipal User user) {
        return ticketService.createTicket(req, user);
    }

    @PostMapping("/tickets/assist-description")
    public Map<String, String> assistDescription(@RequestBody Map<String, String> body) {
        String title = body.getOrDefault("title", "").trim();
        if (title.length() < 3) {
            throw new IllegalArgumentException("Please enter a short subject first so AI can draft the description.");
        }
        String draft = ragService.draftTicketDescription(title, body.getOrDefault("notes", ""));
        return Map.of("description", draft);
    }

    @PatchMapping("/tickets/{id}")
    public TicketResponse update(
            @PathVariable Long id,
            @RequestBody UpdateTicketRequest req,
            @AuthenticationPrincipal User user) {
        return ticketService.updateTicket(id, req, user);
    }

    @PostMapping("/tickets/{id}/comments")
    public CommentResponse addComment(
            @PathVariable Long id,
            @Valid @RequestBody AddCommentRequest req,
            @AuthenticationPrincipal User user) {
        return ticketService.addComment(id, req, user);
    }

    @PostMapping("/tickets/{id}/draft-reply")
    public DraftReplyResponse generateDraftReply(@PathVariable Long id, @AuthenticationPrincipal User user) {
        Ticket ticket = ticketService.getTicketEntity(id, user);
        return ragService.generateDraftReply(ticket, user);
    }

    @PostMapping("/tickets/{id}/resolve")
    public TicketResponse resolveTicket(@PathVariable Long id, @AuthenticationPrincipal User user) {
        return ticketService.resolveTicket(id, user);
    }

    @GetMapping("/users/agents")
    public List<com.resolveai.dto.AuthDtos.UserInfo> listAgents(@AuthenticationPrincipal User user) {
        if (user.getRole() == Role.USER) {
            throw new SecurityException("Only staff can view agent roster.");
        }
        return userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.AGENT || u.getRole() == Role.ADMIN)
                .map(u -> new com.resolveai.dto.AuthDtos.UserInfo(u.getId(), u.getName(), u.getEmail(), u.getRole()))
                .toList();
    }

    @PostMapping("/tickets/{id}/summarize")
    public Map<String, String> summarize(@PathVariable Long id, @AuthenticationPrincipal User user) {
        if (user.getRole() == Role.USER) {
            throw new SecurityException("Only support agents or admins can summarize threads.");
        }
        Ticket ticket = ticketService.getTicketEntity(id, user);
        return Map.of("summary", ragService.summarizeThread(ticket));
    }

    @PostMapping("/tickets/{id}/reopen")
    public TicketResponse reopenTicket(@PathVariable Long id, @AuthenticationPrincipal User user) {
        return ticketService.reopenTicket(id, user);
    }
}
