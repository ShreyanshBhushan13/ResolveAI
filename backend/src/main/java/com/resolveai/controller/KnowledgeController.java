package com.resolveai.controller;

import com.resolveai.dto.RagDtos.*;
import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.resolveai.service.RagService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/knowledge")
public class KnowledgeController {

    private final RagService ragService;

    public KnowledgeController(RagService ragService) {
        this.ragService = ragService;
    }

    @GetMapping("/documents")
    public List<KnowledgeDocResponse> listDocuments() {
        return ragService.listDocuments();
    }

    @PostMapping("/upload")
    public KnowledgeDocResponse uploadPdf(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal User user) throws IOException {
        if (user.getRole() != Role.ADMIN && user.getRole() != Role.AGENT) {
            throw new SecurityException("Only admins or agents can upload knowledge base documents.");
        }
        if (file.isEmpty() || file.getOriginalFilename() == null
                || !file.getOriginalFilename().toLowerCase().endsWith(".pdf")) {
            throw new IllegalArgumentException("Please upload a valid PDF file.");
        }
        return ragService.ingestPdf(file, user);
    }

    @PostMapping("/search")
    public List<RetrievedChunk> semanticSearch(@RequestBody SearchQueryRequest req) {
        if (req.query() == null || req.query().isBlank()) {
            throw new IllegalArgumentException("Search query cannot be empty.");
        }
        return ragService.search(req.query(), req.topK());
    }

    @PostMapping("/documents/{id}/retry")
    public KnowledgeDocResponse retryDocument(@PathVariable Long id, @AuthenticationPrincipal User user) {
        if (user.getRole() != Role.ADMIN && user.getRole() != Role.AGENT) {
            throw new SecurityException("Only admins or agents can retry knowledge base indexing.");
        }
        return ragService.retryIndexing(id);
    }

    @DeleteMapping("/documents/{id}")
    public void deleteDocument(@PathVariable Long id, @AuthenticationPrincipal User user) {
        if (user.getRole() != Role.ADMIN) {
            throw new SecurityException("Only admins can delete knowledge base documents.");
        }
        ragService.deleteDocument(id);
    }
}
