package com.resolveai.controller;

import com.resolveai.dto.AuthDtos.RegisterRequest;
import com.resolveai.dto.AuthDtos.UserInfo;
import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.resolveai.repository.KnowledgeDocumentRepository;
import com.resolveai.repository.TicketCommentRepository;
import com.resolveai.repository.TicketRepository;
import com.resolveai.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final KnowledgeDocumentRepository docRepository;
    private final TicketRepository ticketRepository;
    private final TicketCommentRepository commentRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminController(
            UserRepository userRepository,
            KnowledgeDocumentRepository docRepository,
            TicketRepository ticketRepository,
            TicketCommentRepository commentRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.docRepository = docRepository;
        this.ticketRepository = ticketRepository;
        this.commentRepository = commentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private void requireAdmin(User currentUser) {
        if (currentUser.getRole() != Role.ADMIN) {
            throw new SecurityException("Only admins can manage users and roles.");
        }
    }

    public record AdminUserView(Long id, String name, String email, Role role, boolean active) {}

    @GetMapping("/users")
    public List<AdminUserView> listUsers(@AuthenticationPrincipal User currentUser) {
        requireAdmin(currentUser);
        return userRepository.findAll().stream()
                .map(u -> new AdminUserView(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isActive()))
                .toList();
    }

    @PostMapping("/users")
    public AdminUserView createUser(
            @Valid @RequestBody RegisterRequest req,
            @AuthenticationPrincipal User currentUser) {
        requireAdmin(currentUser);
        if (userRepository.existsByEmail(req.email().toLowerCase().trim())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        Role role = req.role() != null ? req.role() : Role.USER;
        User saved = userRepository.save(new User(
                req.name().trim(),
                req.email().toLowerCase().trim(),
                passwordEncoder.encode(req.password()),
                role
        ));
        return new AdminUserView(saved.getId(), saved.getName(), saved.getEmail(), saved.getRole(), saved.isActive());
    }

    @PatchMapping("/users/{id}/role")
    public AdminUserView updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User currentUser) {
        requireAdmin(currentUser);
        if (currentUser.getId().equals(id)) {
            throw new IllegalArgumentException("You cannot change your own admin role.");
        }
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
        Role newRole = Role.valueOf(body.get("role"));
        target.setRole(newRole);
        User saved = userRepository.save(target);
        return new AdminUserView(saved.getId(), saved.getName(), saved.getEmail(), saved.getRole(), saved.isActive());
    }

    @PatchMapping("/users/{id}/status")
    public AdminUserView updateUserStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> body,
            @AuthenticationPrincipal User currentUser) {
        requireAdmin(currentUser);
        if (currentUser.getId().equals(id)) {
            throw new IllegalArgumentException("You cannot revoke your own admin access.");
        }
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
        boolean active = Boolean.TRUE.equals(body.get("active"));
        target.setActive(active);
        User saved = userRepository.save(target);
        return new AdminUserView(saved.getId(), saved.getName(), saved.getEmail(), saved.getRole(), saved.isActive());
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public void deleteUser(@PathVariable Long id, @AuthenticationPrincipal User currentUser) {
        requireAdmin(currentUser);
        if (currentUser.getId().equals(id)) {
            throw new IllegalArgumentException("You cannot delete your own admin account.");
        }
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));

        // Delete tickets created by this user (cascades their comments)
        List<com.resolveai.model.Ticket> createdTickets = ticketRepository.findByCreatedByIdOrderByUpdatedAtDesc(id);
        if (!createdTickets.isEmpty()) {
            ticketRepository.deleteAll(createdTickets);
            ticketRepository.flush();
        }

        // Reassign uploaded knowledge docs, unassign tickets, and reassign replies to the Admin
        docRepository.findAll().stream()
                .filter(d -> d.getUploadedBy() != null && d.getUploadedBy().getId().equals(id))
                .forEach(d -> {
                    d.setUploadedBy(currentUser);
                    docRepository.save(d);
                });

        ticketRepository.findAll().stream()
                .filter(t -> t.getAssignedTo() != null && t.getAssignedTo().getId().equals(id))
                .forEach(t -> {
                    t.setAssignedTo(null);
                    ticketRepository.save(t);
                });

        commentRepository.findAll().stream()
                .filter(c -> c.getAuthor() != null && c.getAuthor().getId().equals(id))
                .forEach(c -> {
                    c.setAuthor(currentUser);
                    commentRepository.save(c);
                });

        userRepository.delete(target);
    }
}
