package com.resolveai.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "knowledge_documents")
public class KnowledgeDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 255)
    private String filename;

    @Column(nullable = false)
    private int chunkCount;

    @Column(nullable = false)
    private long fileSizeBytes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by_id", nullable = false)
    private User uploadedBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, columnDefinition = "varchar(20) not null default 'INDEXED'")
    private IndexingStatus indexingStatus = IndexingStatus.INDEXED;

    @Column(length = 500)
    private String indexingError;

    @Column(columnDefinition = "TEXT")
    private String extractedText;

    @Column(nullable = false, updatable = false)
    private Instant uploadedAt = Instant.now();

    public KnowledgeDocument() {}

    public KnowledgeDocument(String filename, int chunkCount, long fileSizeBytes, User uploadedBy) {
        this.filename = filename;
        this.chunkCount = chunkCount;
        this.fileSizeBytes = fileSizeBytes;
        this.uploadedBy = uploadedBy;
    }

    public Long getId() { return id; }
    public String getFilename() { return filename; }
    public int getChunkCount() { return chunkCount; }
    public long getFileSizeBytes() { return fileSizeBytes; }
    public User getUploadedBy() { return uploadedBy; }
    public void setUploadedBy(User uploadedBy) { this.uploadedBy = uploadedBy; }
    public IndexingStatus getIndexingStatus() { return indexingStatus; }
    public void setIndexingStatus(IndexingStatus indexingStatus) { this.indexingStatus = indexingStatus; }
    public String getIndexingError() { return indexingError; }
    public void setIndexingError(String indexingError) { this.indexingError = indexingError; }
    public String getExtractedText() { return extractedText; }
    public void setExtractedText(String extractedText) { this.extractedText = extractedText; }
    public Instant getUploadedAt() { return uploadedAt; }
}
