package com.resolveai.service;

import com.resolveai.dto.TicketDtos.*;
import com.resolveai.ml.TicketMlService;
import com.resolveai.model.*;
import com.resolveai.repository.TicketCommentRepository;
import com.resolveai.repository.TicketRepository;
import com.resolveai.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;

@Service
public class TicketService {

    private final TicketRepository ticketRepository;
    private final TicketCommentRepository commentRepository;
    private final UserRepository userRepository;
    private final TicketMlService ticketMlService;

    public TicketService(
            TicketRepository ticketRepository,
            TicketCommentRepository commentRepository,
            UserRepository userRepository,
            TicketMlService ticketMlService) {
        this.ticketRepository = ticketRepository;
        this.commentRepository = commentRepository;
        this.userRepository = userRepository;
        this.ticketMlService = ticketMlService;
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listTickets(User currentUser) {
        List<Ticket> tickets = currentUser.getRole() == Role.USER
                ? ticketRepository.findByCreatedByIdOrderByUpdatedAtDesc(currentUser.getId())
                : ticketRepository.findAllByOrderByUpdatedAtDesc();

        return tickets.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public PagedTicketResponse listTicketsPaged(
            User currentUser,
            TicketStatus status,
            TicketPriority priority,
            TicketCategory category,
            Boolean assignedToMe,
            String q,
            int page,
            int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));

        Specification<Ticket> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (currentUser.getRole() == Role.USER) {
                predicates.add(cb.equal(root.get("createdBy").get("id"), currentUser.getId()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }
            if (category != null) {
                predicates.add(cb.equal(root.get("category"), category));
            }
            if (Boolean.TRUE.equals(assignedToMe)) {
                predicates.add(cb.equal(root.get("assignedTo").get("id"), currentUser.getId()));
            }
            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("description")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Ticket> result = ticketRepository.findAll(
                spec,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt"))
        );

        return new PagedTicketResponse(
                result.getContent().stream().map(this::toResponse).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public Ticket getTicketEntity(Long id, User currentUser) {
        Ticket ticket = ticketRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Ticket not found: " + id));
        if (currentUser.getRole() == Role.USER && !ticket.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new SecurityException("You do not have access to this ticket.");
        }
        ticket.getCreatedBy().getName();
        ticket.getComments().forEach(c -> c.getAuthor().getName());
        return ticket;
    }

    @Transactional(readOnly = true)
    public TicketResponse getTicket(Long id, User currentUser) {
        return toResponse(getTicketEntity(id, currentUser));
    }

    @Transactional
    public TicketResponse createTicket(CreateTicketRequest req, User currentUser) {
        var prediction = ticketMlService.predict(req.title(), req.description());

        Ticket ticket = new Ticket();
        ticket.setTitle(req.title().trim());
        ticket.setDescription(req.description().trim());
        ticket.setPriority(req.priority() != null ? req.priority() : prediction.predictedPriority());
        ticket.setCategory(req.category() != null ? req.category() : prediction.predictedCategory());
        ticket.setStatus(TicketStatus.OPEN);
        ticket.setCreatedBy(currentUser);

        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse updateTicket(Long id, UpdateTicketRequest req, User currentUser) {
        if (currentUser.getRole() == Role.USER) {
            throw new SecurityException("Only agents or admins can update ticket triage fields.");
        }
        Ticket ticket = ticketRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Ticket not found: " + id));

        if (req.status() != null) ticket.setStatus(req.status());
        if (req.priority() != null) ticket.setPriority(req.priority());
        if (req.category() != null) ticket.setCategory(req.category());
        if (req.assignedToId() != null) {
            User assignee = userRepository.findById(req.assignedToId())
                    .orElseThrow(() -> new IllegalArgumentException("Assignee not found: " + req.assignedToId()));
            if (assignee.getRole() != Role.AGENT && assignee.getRole() != Role.ADMIN) {
                throw new IllegalArgumentException("Tickets can only be assigned to an AGENT or ADMIN.");
            }
            ticket.setAssignedTo(assignee);
        }

        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse resolveTicket(Long id, User currentUser) {
        Ticket ticket = getTicketEntity(id, currentUser);
        ticket.setStatus(TicketStatus.RESOLVED);
        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public TicketResponse reopenTicket(Long id, User currentUser) {
        Ticket ticket = getTicketEntity(id, currentUser);
        ticket.setStatus(TicketStatus.OPEN);
        return toResponse(ticketRepository.save(ticket));
    }

    @Transactional
    public CommentResponse addComment(Long ticketId, AddCommentRequest req, User currentUser) {
        Ticket ticket = getTicketEntity(ticketId, currentUser);
        TicketComment entity = new TicketComment(ticket, currentUser, req.content().trim(), req.aiAssisted());
        entity.setAiHelpful(req.aiHelpful());
        TicketComment comment = commentRepository.save(entity);

        if (currentUser.getRole() != Role.USER && ticket.getStatus() == TicketStatus.OPEN) {
            ticket.setStatus(TicketStatus.IN_PROGRESS);
        }
        ticket.onUpdate();
        ticketRepository.save(ticket);

        return new CommentResponse(
                comment.getId(),
                currentUser.getName(),
                currentUser.getRole().name(),
                comment.getContent(),
                comment.isAiAssisted(),
                comment.getAiHelpful(),
                comment.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public TicketStatsResponse getStats(User currentUser) {
        if (currentUser.getRole() == Role.USER) {
            List<Ticket> mine = ticketRepository.findByCreatedByIdOrderByUpdatedAtDesc(currentUser.getId());
            long open = mine.stream().filter(t -> t.getStatus() == TicketStatus.OPEN).count();
            long inProgress = mine.stream().filter(t -> t.getStatus() == TicketStatus.IN_PROGRESS).count();
            long resolved = mine.stream()
                    .filter(t -> t.getStatus() == TicketStatus.RESOLVED || t.getStatus() == TicketStatus.CLOSED)
                    .count();
            long urgent = mine.stream()
                    .filter(t -> t.getPriority() == TicketPriority.CRITICAL || t.getPriority() == TicketPriority.HIGH)
                    .count();
            return new TicketStatsResponse(mine.size(), open, inProgress, resolved, urgent);
        }
        long total = ticketRepository.count();
        long open = ticketRepository.countByStatus(TicketStatus.OPEN);
        long inProgress = ticketRepository.countByStatus(TicketStatus.IN_PROGRESS);
        long resolved = ticketRepository.countByStatus(TicketStatus.RESOLVED)
                + ticketRepository.countByStatus(TicketStatus.CLOSED);
        long urgent = ticketRepository.countByPriority(TicketPriority.CRITICAL)
                + ticketRepository.countByPriority(TicketPriority.HIGH);
        return new TicketStatsResponse(total, open, inProgress, resolved, urgent);
    }

    private TicketResponse toResponse(Ticket t) {
        List<CommentResponse> comments = t.getComments().stream()
                .map(c -> new CommentResponse(
                        c.getId(),
                        c.getAuthor().getName(),
                        c.getAuthor().getRole().name(),
                        c.getContent(),
                        c.isAiAssisted(),
                        c.getAiHelpful(),
                        c.getCreatedAt()
                ))
                .toList();

        return new TicketResponse(
                t.getId(),
                t.getTitle(),
                t.getDescription(),
                t.getStatus(),
                t.getPriority(),
                t.getCategory(),
                t.getCreatedBy().getName(),
                t.getCreatedBy().getEmail(),
                t.getAssignedTo() != null ? t.getAssignedTo().getName() : null,
                comments,
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }
}
