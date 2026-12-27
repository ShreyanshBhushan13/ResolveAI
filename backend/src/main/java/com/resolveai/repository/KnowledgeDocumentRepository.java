package com.resolveai.repository;

import com.resolveai.model.KnowledgeDocument;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, Long> {
    @EntityGraph(attributePaths = "uploadedBy")
    List<KnowledgeDocument> findAllByOrderByUploadedAtDesc();
    List<KnowledgeDocument> findByUploadedById(Long userId);
    @EntityGraph(attributePaths = "uploadedBy")
    Optional<KnowledgeDocument> findWithUploaderById(Long id);
}
