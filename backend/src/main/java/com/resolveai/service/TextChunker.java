package com.resolveai.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Splits long document text into overlapping chunks while respecting word boundaries.
 */
@Component
public class TextChunker {

    private final int chunkSize;
    private final int chunkOverlap;

    public TextChunker(
            @Value("${resolveai.rag.chunk-size:600}") int chunkSize,
            @Value("${resolveai.rag.chunk-overlap:100}") int chunkOverlap) {
        if (chunkOverlap >= chunkSize) {
            throw new IllegalArgumentException("chunkOverlap must be smaller than chunkSize");
        }
        this.chunkSize = chunkSize;
        this.chunkOverlap = chunkOverlap;
    }

    public List<String> chunk(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return List.of();
        }

        String normalized = rawText.replaceAll("\\s+", " ").trim();
        if (normalized.length() <= chunkSize) {
            return List.of(normalized);
        }

        List<String> chunks = new ArrayList<>();
        int start = 0;

        while (start < normalized.length()) {
            int end = Math.min(start + chunkSize, normalized.length());

            // Avoid slicing a word in half when not at the very end
            if (end < normalized.length()) {
                int lastSpace = normalized.lastIndexOf(' ', end);
                if (lastSpace > start + (chunkSize / 2)) {
                    end = lastSpace;
                }
            }

            String piece = normalized.substring(start, end).trim();
            if (!piece.isEmpty()) {
                chunks.add(piece);
            }

            if (end >= normalized.length()) {
                break;
            }

            int nextStart = Math.max(0, end - chunkOverlap);
            // Snap nextStart forward to a word boundary if possible
            int spaceAfter = normalized.indexOf(' ', nextStart);
            if (spaceAfter > nextStart && spaceAfter < end) {
                nextStart = spaceAfter + 1;
            }
            if (nextStart <= start) {
                nextStart = end;
            }
            start = nextStart;
        }

        return chunks;
    }
}
