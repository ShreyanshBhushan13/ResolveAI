package com.resolveai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.resolveai.dto.RagDtos.RetrievedChunk;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.*;

/**
 * Lightweight REST client for ChromaDB (v2 API with automatic collection provisioning).
 */
@Service
public class ChromaService {

    private static final String BASE_PATH = "/api/v2/tenants/default_tenant/databases/default_database";

    private final RestClient restClient;
    private final String collectionName;
    private volatile String cachedCollectionId;

    public ChromaService(
            RestClient.Builder builder,
            @Value("${resolveai.chromadb.url:http://localhost:8000}") String chromaUrl,
            @Value("${resolveai.chromadb.collection-name:resolveai_kb}") String collectionName) {
        this.restClient = builder.baseUrl(chromaUrl).build();
        this.collectionName = collectionName;
    }

    public synchronized String getOrCreateCollectionId() {
        if (cachedCollectionId != null) {
            return cachedCollectionId;
        }

        Map<String, Object> body = Map.of(
                "name", collectionName,
                "get_or_create", true,
                "metadata", Map.of("hnsw:space", "cosine")
        );

        JsonNode res = restClient.post()
                .uri(BASE_PATH + "/collections")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(JsonNode.class);

        if (res == null || !res.has("id")) {
            throw new IllegalStateException("Failed to initialize ChromaDB collection: " + collectionName);
        }

        cachedCollectionId = res.get("id").asText();
        return cachedCollectionId;
    }

    public void addChunks(Long docId, String filename, List<String> chunks, List<List<Double>> embeddings) {
        String collectionId = getOrCreateCollectionId();

        List<String> ids = new ArrayList<>();
        List<Map<String, Object>> metadatas = new ArrayList<>();
        for (int i = 0; i < chunks.size(); i++) {
            ids.add("doc-" + docId + "-chunk-" + i);
            metadatas.add(Map.of(
                    "docId", docId,
                    "filename", filename,
                    "chunkIndex", i
            ));
        }

        Map<String, Object> payload = Map.of(
                "ids", ids,
                "embeddings", embeddings,
                "documents", chunks,
                "metadatas", metadatas
        );

        restClient.post()
                .uri(BASE_PATH + "/collections/{id}/add", collectionId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .toBodilessEntity();
    }

    public List<RetrievedChunk> query(List<Double> queryEmbedding, int topK) {
        String collectionId = getOrCreateCollectionId();

        Map<String, Object> payload = Map.of(
                "query_embeddings", List.of(queryEmbedding),
                "n_results", topK,
                "include", List.of("documents", "metadatas", "distances")
        );

        JsonNode res = restClient.post()
                .uri(BASE_PATH + "/collections/{id}/query", collectionId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .body(JsonNode.class);

        if (res == null || !res.has("documents") || res.get("documents").isEmpty()) {
            return List.of();
        }

        JsonNode docs = res.get("documents").get(0);
        JsonNode metas = res.get("metadatas").get(0);
        JsonNode distances = res.get("distances").get(0);

        List<RetrievedChunk> results = new ArrayList<>();
        for (int i = 0; i < docs.size(); i++) {
            String content = docs.get(i).asText();
            JsonNode meta = metas.get(i);
            String filename = meta.has("filename") ? meta.get("filename").asText() : "unknown.pdf";
            int chunkIndex = meta.has("chunkIndex") ? meta.get("chunkIndex").asInt() : i;
            double distance = distances.get(i).asDouble();
            double similarity = Math.max(0.0, Math.min(1.0, 1.0 - distance));

            results.add(new RetrievedChunk(filename, chunkIndex, Math.round(similarity * 1000.0) / 10.0, content));
        }
        return results;
    }

    public void deleteDocumentChunks(Long docId) {
        String collectionId = getOrCreateCollectionId();
        Map<String, Object> payload = Map.of("where", Map.of("docId", docId));

        restClient.post()
                .uri(BASE_PATH + "/collections/{id}/delete", collectionId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .toBodilessEntity();
    }
}
