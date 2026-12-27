package com.resolveai.dto;

import com.resolveai.model.IndexingStatus;
import java.time.Instant;
import java.util.List;

public class RagDtos {
    public record RetrievedChunk(
            String filename,
            int chunkIndex,
            double similarityScore,
            String content
    ) {}

    public record DraftReplyResponse(
            String draftReply,
            List<RetrievedChunk> citations,
            boolean grounded
    ) {}

    public record SearchQueryRequest(String query, Integer topK) {}

    public record KnowledgeDocResponse(
            Long id,
            String filename,
            int chunkCount,
            long fileSizeBytes,
            String uploadedByName,
            Instant uploadedAt,
            IndexingStatus indexingStatus,
            String indexingError
    ) {}
}
