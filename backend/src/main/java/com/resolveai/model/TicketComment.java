package com.resolveai.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ticket_comments")
public class TicketComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ticket_id", nullable = false)
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(nullable = false)
    private boolean aiAssisted = false;

    @Column
    private Boolean aiHelpful;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public TicketComment() {}

    public TicketComment(Ticket ticket, User author, String content, boolean aiAssisted) {
        this.ticket = ticket;
        this.author = author;
        this.content = content;
        this.aiAssisted = aiAssisted;
    }

    public Long getId() { return id; }
    public Ticket getTicket() { return ticket; }
    public void setTicket(Ticket ticket) { this.ticket = ticket; }
    public User getAuthor() { return author; }
    public void setAuthor(User author) { this.author = author; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public boolean isAiAssisted() { return aiAssisted; }
    public Boolean getAiHelpful() { return aiHelpful; }
    public void setAiHelpful(Boolean aiHelpful) { this.aiHelpful = aiHelpful; }
    public void setAiAssisted(boolean aiAssisted) { this.aiAssisted = aiAssisted; }
    public Instant getCreatedAt() { return createdAt; }
}
