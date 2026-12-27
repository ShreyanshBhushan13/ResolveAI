package com.resolveai.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class GeminiEmbeddingService implements EmbeddingService {

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public GeminiEmbeddingService(
            RestClient.Builder builder,
            @Value("${resolveai.gemini.api-key:}") String apiKey,
            @Value("${resolveai.gemini.embedding-model:gemini-embedding-001}") String model) {
        this.restClient = builder
                .baseUrl("https://generativelanguage.googleapis.com/v1beta")
                .build();
        this.apiKey = apiKey;
        this.model = model;
    }

    @Override
    public List<Double> embed(String text) {
        if (apiKey == null || apiKey.isBlank() || apiKey.equals("your_gemini_api_key_here")) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured. Add it to your environment or .env file.");
        }

        Map<String, Object> body = Map.of(
                "model", "models/" + model,
                "content", Map.of("parts", List.of(Map.of("text", text)))
        );

        JsonNode response = restClient.post()
                .uri("/models/{model}:embedContent?key={key}", model, apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(JsonNode.class);

        if (response == null || !response.has("embedding") || !response.get("embedding").has("values")) {
            throw new IllegalStateException("Invalid embedding response from Gemini API");
        }

        List<Double> vector = new ArrayList<>();
        for (JsonNode val : response.get("embedding").get("values")) {
            vector.add(val.asDouble());
        }
        return vector;
    }
}
