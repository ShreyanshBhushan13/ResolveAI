package com.resolveai.service;

import com.resolveai.dto.RagDtos.DraftReplyResponse;
import com.resolveai.dto.RagDtos.KnowledgeDocResponse;
import com.resolveai.dto.RagDtos.RetrievedChunk;
import com.resolveai.model.IndexingStatus;
import com.resolveai.model.KnowledgeDocument;
import com.resolveai.model.Ticket;
import com.resolveai.model.User;
import com.resolveai.repository.KnowledgeDocumentRepository;
import io.micrometer.core.instrument.MeterRegistry;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Service
public class RagService {

    private static final Logger log = LoggerFactory.getLogger(RagService.class);

    private final TextChunker textChunker;
    private final EmbeddingService embeddingService;
    private final ChromaService chromaService;
    private final GroqService groqService;
    private final KnowledgeDocumentRepository docRepository;
    private final int defaultTopK;

    @Autowired(required = false)
    private MeterRegistry meterRegistry;

    public RagService(
            TextChunker textChunker,
            EmbeddingService embeddingService,
            ChromaService chromaService,
            GroqService groqService,
            KnowledgeDocumentRepository docRepository,
            @Value("${resolveai.rag.top-k:3}") int defaultTopK) {
        this.textChunker = textChunker;
        this.embeddingService = embeddingService;
        this.chromaService = chromaService;
        this.groqService = groqService;
        this.docRepository = docRepository;
        this.defaultTopK = defaultTopK;
    }

    public KnowledgeDocResponse ingestPdf(MultipartFile file, User uploader) throws IOException {
        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf";
        String extractedText;

        try (PDDocument pdf = Loader.loadPDF(file.getBytes())) {
            PDFTextStripper stripper = new PDFTextStripper();
            extractedText = stripper.getText(pdf);
        }

        List<String> chunks = textChunker.chunk(extractedText);
        if (chunks.isEmpty()) {
            throw new IllegalArgumentException("No readable text found inside PDF: " + filename);
        }

        KnowledgeDocument doc = new KnowledgeDocument(filename, chunks.size(), file.getSize(), uploader);
        doc.setIndexingStatus(IndexingStatus.PENDING);
        doc.setExtractedText(extractedText);
        doc = docRepository.save(doc);

        return indexChunks(doc, chunks, uploader.getName());
    }

    public KnowledgeDocResponse retryIndexing(Long docId) {
        KnowledgeDocument doc = docRepository.findWithUploaderById(docId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + docId));
        if (doc.getExtractedText() == null || doc.getExtractedText().isBlank()) {
            throw new IllegalStateException("Original PDF text is not available for retry. Please delete and re-upload.");
        }
        String uploaderName = doc.getUploadedBy() != null ? doc.getUploadedBy().getName() : "Admin";
        List<String> chunks = textChunker.chunk(doc.getExtractedText());
        doc.setIndexingStatus(IndexingStatus.PENDING);
        doc.setIndexingError(null);
        doc = docRepository.save(doc);
        return indexChunks(doc, chunks, uploaderName);
    }

    private KnowledgeDocResponse indexChunks(KnowledgeDocument doc, List<String> chunks, String uploaderName) {
        try {
            List<List<Double>> embeddings = new ArrayList<>();
            for (String chunk : chunks) {
                embeddings.add(embeddingService.embed(chunk));
            }
            chromaService.addChunks(doc.getId(), doc.getFilename(), chunks, embeddings);
            doc.setIndexingStatus(IndexingStatus.INDEXED);
            doc.setIndexingError(null);
        } catch (RuntimeException ex) {
            log.warn("ChromaDB indexing failed for doc {}: {}", doc.getId(), ex.getMessage());
            if (meterRegistry != null) {
                meterRegistry.counter("resolveai.rag.indexing.failed").increment();
            }
            doc.setIndexingStatus(IndexingStatus.FAILED);
            String msg = ex.getMessage() != null ? ex.getMessage() : "Vector store indexing failed";
            doc.setIndexingError(msg.length() > 450 ? msg.substring(0, 450) : msg);
        }
        doc = docRepository.save(doc);
        return toDocResponse(doc, uploaderName);
    }

    private KnowledgeDocResponse toDocResponse(KnowledgeDocument d, String uploaderName) {
        return new KnowledgeDocResponse(
                d.getId(),
                d.getFilename(),
                d.getChunkCount(),
                d.getFileSizeBytes(),
                uploaderName,
                d.getUploadedAt(),
                d.getIndexingStatus(),
                d.getIndexingError()
        );
    }

    private static final double MIN_SIMILARITY_PERCENT = 58.0;

    public List<RetrievedChunk> search(String query, Integer topK) {
        int k = (topK != null && topK > 0 && topK <= 10) ? topK : defaultTopK;
        List<Double> queryVector = embeddingService.embed(query);
        return chromaService.query(queryVector, k).stream()
                .filter(c -> c.similarityScore() >= MIN_SIMILARITY_PERCENT)
                .toList();
    }

    @Transactional(readOnly = true)
    public DraftReplyResponse generateDraftReply(Ticket ticket, User currentUser) {
        StringBuilder conversationSb = new StringBuilder();
        String latestFollowUp = "";
        if (ticket.getComments() != null && !ticket.getComments().isEmpty()) {
            for (var c : ticket.getComments()) {
                conversationSb.append("- ")
                        .append(c.getAuthor().getName())
                        .append(" (").append(c.getAuthor().getRole()).append("): ")
                        .append(c.getContent()).append("\n");
                latestFollowUp = c.getContent();
            }
        }

        String queryText = ticket.getTitle() + "\n" + ticket.getDescription()
                + (latestFollowUp.isBlank() ? "" : "\n" + latestFollowUp);
        List<RetrievedChunk> citations = search(queryText, defaultTopK);

        if (citations.isEmpty()) {
            return new DraftReplyResponse(
                    "No matching knowledge base documents were found in ChromaDB. Please upload relevant runbooks or FAQs first.",
                    List.of(),
                    false
            );
        }

        StringBuilder context = new StringBuilder();
        for (int i = 0; i < citations.size(); i++) {
            RetrievedChunk c = citations.get(i);
            context.append(String.format("[Source %d: %s | Chunk #%d | Match: %.1f%%]\n%s\n\n",
                    i + 1, c.filename(), c.chunkIndex() + 1, c.similarityScore(), c.content()));
        }

        boolean isSelfService = currentUser != null && currentUser.getRole() == com.resolveai.model.Role.USER;
        String reporterName = ticket.getCreatedBy() != null ? ticket.getCreatedBy().getName() : "there";
        String agentName = isSelfService
                ? "ResolveAI Assistant"
                : (currentUser != null ? currentUser.getName() : "ResolveAI Support");

        String citationRule = isSelfService
                ? "3. Do NOT include [Source 1] or [Source 2] tags in the text."
                : "3. Cite sources inline like [Source 1] or [Source 2].";

        String systemPrompt = String.format("""
                You are ResolveAI, an expert enterprise technical support assistant.
                Draft a polite, clear, actionable reply for a support agent to send to the user.
                STRICT RULES:
                1. Address the user by their actual name and sign off as %s (NEVER use placeholders like [User Name] or [Your Name]).
                2. Base your troubleshooting steps ONLY on the provided Knowledge Base Sources.
                %s
                4. Write in clean plain text (do NOT use **bold** markdown asterisks).
                5. Keep it concise and structured with numbered steps.
                """, agentName, citationRule);

        String userPrompt = String.format("""
                USER NAME: %s
                AGENT NAME: %s
                TICKET TITLE: %s
                CATEGORY: %s | PRIORITY: %s
                USER DESCRIPTION:
                %s

                CONVERSATION HISTORY SO FAR:
                %s

                KNOWLEDGE BASE SOURCES:
                %s
                """,
                reporterName, agentName,
                ticket.getTitle(), ticket.getCategory(), ticket.getPriority(),
                ticket.getDescription(),
                conversationSb.isEmpty() ? "(No prior replies yet)" : conversationSb.toString(),
                context);

        String draft = groqService.generateReply(systemPrompt, userPrompt)
                .replace("**", "")
                .replace("[User Name]", reporterName)
                .replace("[user name]", reporterName)
                .replace("[Your Name]", agentName)
                .replace("[your name]", agentName);
        return new DraftReplyResponse(draft, citations, true);
    }

    @Transactional(readOnly = true)
    public String summarizeThread(Ticket ticket) {
        StringBuilder sb = new StringBuilder();
        sb.append("Title: ").append(ticket.getTitle()).append("\n");
        sb.append("Description: ").append(ticket.getDescription()).append("\n\nConversation:\n");
        if (ticket.getComments() == null || ticket.getComments().isEmpty()) {
            sb.append("(No replies yet.)");
        } else {
            for (var c : ticket.getComments()) {
                sb.append("- ").append(c.getAuthor().getName())
                        .append(" (").append(c.getAuthor().getRole()).append("): ")
                        .append(c.getContent()).append("\n");
            }
        }

        String systemPrompt = """
                Summarize this support ticket and its conversation in 3 short, clear plain-text bullet points:
                1. Core Issue
                2. What Has Been Tried / Discussed
                3. Current Status / Next Step
                Do NOT use **bold** markdown asterisks.
                """;
        return groqService.generateReply(systemPrompt, sb.toString()).replace("**", "");
    }

    public String draftTicketDescription(String title, String roughNotes) {
        String systemPrompt = """
                You help a user write a clear, concise support ticket description (2-3 short sentences).
                Include likely impact and what needs to be checked.
                Write in plain text (no markdown, no placeholders like [Your Name]).
                """;
        String userPrompt = "Subject: " + title
                + (roughNotes != null && !roughNotes.isBlank() ? "\nRough notes: " + roughNotes : "");
        return groqService.generateReply(systemPrompt, userPrompt).replace("**", "").trim();
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocResponse> listDocuments() {
        return docRepository.findAllByOrderByUploadedAtDesc().stream()
                .map(d -> toDocResponse(d, d.getUploadedBy().getName()))
                .toList();
    }

    @Transactional
    public void deleteDocument(Long docId) {
        if (!docRepository.existsById(docId)) {
            throw new IllegalArgumentException("Document not found: " + docId);
        }
        try {
            chromaService.deleteDocumentChunks(docId);
        } catch (RuntimeException ex) {
            log.warn("ChromaDB cleanup failed for doc {}, deleting DB record anyway: {}", docId, ex.getMessage());
        }
        docRepository.deleteById(docId);
    }
}
