package com.resolveai.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class GroqService {

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public GroqService(
            RestClient.Builder builder,
            @Value("${resolveai.groq.api-key:}") String apiKey,
            @Value("${resolveai.groq.model:openai/gpt-oss-20b}") String model) {
        this.restClient = builder
                .baseUrl("https://api.groq.com/openai/v1")
                .build();
        this.apiKey = apiKey;
        this.model = model;
    }

    public String generateReply(String systemPrompt, String userPrompt) {
        if (apiKey == null || apiKey.isBlank() || apiKey.equals("your_groq_api_key_here")) {
            throw new IllegalStateException("GROQ_API_KEY is not configured. Add it to your environment or .env file.");
        }

        Map<String, Object> body = Map.of(
                "model", model,
                "temperature", 0.2,
                "max_tokens", 600,
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)
                )
        );

        JsonNode response = restClient.post()
                .uri("/chat/completions")
                .header("Authorization", "Bearer " + apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(JsonNode.class);

        if (response == null || !response.has("choices") || response.get("choices").isEmpty()) {
            throw new IllegalStateException("Empty response from Groq API");
        }

        return response.get("choices").get(0).get("message").get("content").asText();
    }
}
