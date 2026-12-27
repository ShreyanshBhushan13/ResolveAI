package com.resolveai.repository;

import com.resolveai.model.KnowledgeDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, Long> {
    List<KnowledgeDocument> findAllByOrderByUploadedAtDesc();
    List<KnowledgeDocument> findByUploadedById(Long userId);
}
