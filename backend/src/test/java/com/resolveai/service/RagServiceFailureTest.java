package com.resolveai.service;

import com.resolveai.dto.RagDtos.DraftReplyResponse;
import com.resolveai.dto.RagDtos.KnowledgeDocResponse;
import com.resolveai.dto.RagDtos.RetrievedChunk;
import com.resolveai.model.IndexingStatus;
import com.resolveai.model.KnowledgeDocument;
import com.resolveai.model.Role;
import com.resolveai.model.Ticket;
import com.resolveai.model.User;
import com.resolveai.repository.KnowledgeDocumentRepository;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RagServiceFailureTest {

    private byte[] createSamplePdfBytes(String text) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText(text);
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void ingestMarksFailedOnChromaErrorAndRetryRecoversToIndexed() throws Exception {
        TextChunker chunker = new TextChunker(500, 50);
        EmbeddingService embeddingService = mock(EmbeddingService.class);
        ChromaService chromaService = mock(ChromaService.class);
        GroqService groqService = mock(GroqService.class);
        KnowledgeDocumentRepository docRepo = mock(KnowledgeDocumentRepository.class);

        when(embeddingService.embed(anyString())).thenReturn(List.of(0.1, 0.2, 0.3));
        when(docRepo.save(any(KnowledgeDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        doThrow(new RuntimeException("ChromaDB connection refused"))
                .when(chromaService).addChunks(any(), anyString(), anyList(), anyList());

        RagService ragService = new RagService(chunker, embeddingService, chromaService, groqService, docRepo, 3);
        User uploader = new User("Admin", "admin@resolveai.io", "hash", Role.ADMIN);
        MockMultipartFile file = new MockMultipartFile(
                "file", "runbook.pdf", "application/pdf",
                createSamplePdfBytes("Restart WireGuard service and flush DNS cache.")
        );

        KnowledgeDocResponse failed = ragService.ingestPdf(file, uploader);
        assertEquals(IndexingStatus.FAILED, failed.indexingStatus());
        assertNotNull(failed.indexingError());

        // Now simulate ChromaDB recovery and retry
        KnowledgeDocument stored = new KnowledgeDocument("runbook.pdf", 1, 100L, uploader);
        stored.setIndexingStatus(IndexingStatus.FAILED);
        stored.setExtractedText("Restart WireGuard service and flush DNS cache.");
        when(docRepo.findWithUploaderById(1L)).thenReturn(Optional.of(stored));
        doNothing().when(chromaService).addChunks(any(), anyString(), anyList(), anyList());

        KnowledgeDocResponse recovered = ragService.retryIndexing(1L);
        assertEquals(IndexingStatus.INDEXED, recovered.indexingStatus());
        assertNull(recovered.indexingError());
    }

    @Test
    void weakRetrievalDeclinesToAnswerAndNeverCallsLlm() {
        TextChunker chunker = new TextChunker(500, 50);
        EmbeddingService embeddingService = mock(EmbeddingService.class);
        ChromaService chromaService = mock(ChromaService.class);
        GroqService groqService = mock(GroqService.class);
        KnowledgeDocumentRepository docRepo = mock(KnowledgeDocumentRepository.class);

        when(embeddingService.embed(anyString())).thenReturn(List.of(0.1, 0.2, 0.3));
        when(chromaService.query(anyList(), anyInt())).thenReturn(List.of(
                new RetrievedChunk("Unrelated_Guide.pdf", 0, 42.5, "Unrelated content below threshold")
        ));

        RagService ragService = new RagService(chunker, embeddingService, chromaService, groqService, docRepo, 3);
        User user = new User("Rohan", "user@resolveai.io", "hash", Role.USER);
        Ticket ticket = new Ticket();
        ticket.setTitle("Unknown printer error");
        ticket.setDescription("Printer blinks orange light twice.");

        DraftReplyResponse response = ragService.generateDraftReply(ticket, user);
        assertFalse(response.grounded());
        assertTrue(response.citations().isEmpty());
        verifyNoInteractions(groqService);
    }

    @Test
    void aiProviderFailurePropagatesCleanly() {
        TextChunker chunker = new TextChunker(500, 50);
        EmbeddingService embeddingService = mock(EmbeddingService.class);
        ChromaService chromaService = mock(ChromaService.class);
        GroqService groqService = mock(GroqService.class);
        KnowledgeDocumentRepository docRepo = mock(KnowledgeDocumentRepository.class);

        when(embeddingService.embed(anyString())).thenReturn(List.of(0.1, 0.2, 0.3));
        when(chromaService.query(anyList(), anyInt())).thenReturn(List.of(
                new RetrievedChunk("VPN_Troubleshooting_Guide.pdf", 0, 81.0, "Set PersistentKeepalive = 25")
        ));
        when(groqService.generateReply(anyString(), anyString()))
                .thenThrow(new IllegalStateException("GROQ_API_KEY is not configured."));

        RagService ragService = new RagService(chunker, embeddingService, chromaService, groqService, docRepo, 3);
        User user = new User("Rohan", "user@resolveai.io", "hash", Role.USER);
        Ticket ticket = new Ticket();
        ticket.setTitle("VPN drops");
        ticket.setDescription("WireGuard VPN disconnects every 5 minutes.");
        ticket.setCreatedBy(user);

        assertThrows(IllegalStateException.class, () -> ragService.generateDraftReply(ticket, user));
    }
}
