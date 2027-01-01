package com.resolveai.dto;

import com.resolveai.model.TicketCategory;
import com.resolveai.model.TicketPriority;
import com.resolveai.model.TicketStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public class TicketDtos {
    public record CreateTicketRequest(
            @NotBlank @Size(min = 4, max = 200) String title,
            @NotBlank @Size(min = 10) String description,
            TicketPriority priority,
            TicketCategory category
    ) {}

    public record UpdateTicketRequest(
            TicketStatus status,
            TicketPriority priority,
            TicketCategory category,
            Long assignedToId
    ) {}

    public record AddCommentRequest(
            @NotBlank String content,
            boolean aiAssisted,
            Boolean aiHelpful
    ) {}

    public record CommentResponse(
            Long id,
            String authorName,
            String authorRole,
            String content,
            boolean aiAssisted,
            Boolean aiHelpful,
            Instant createdAt
    ) {}

    public record TicketResponse(
            Long id,
            String title,
            String description,
            TicketStatus status,
            TicketPriority priority,
            TicketCategory category,
            String createdByName,
            String createdByEmail,
            String assignedToName,
            List<CommentResponse> comments,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record TicketStatsResponse(
            long total,
            long open,
            long inProgress,
            long resolved,
            long criticalOrHigh
    ) {}

    public record PagedTicketResponse(
            List<TicketResponse> items,
            int page,
            int size,
            long totalItems,
            int totalPages
    ) {}
}
