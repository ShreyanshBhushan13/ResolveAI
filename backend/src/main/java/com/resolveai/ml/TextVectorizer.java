package com.resolveai.ml;

import java.util.*;

/**
 * Simple, interview-friendly Bag-of-Words + IDF weighted integer vectorizer for Smile Naive Bayes.
 */
public class TextVectorizer {

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "is", "at", "which", "on", "and", "a", "an", "to", "for", "of",
            "in", "with", "my", "our", "it", "this", "that", "from", "by", "as",
            "are", "was", "be", "or", "when", "after", "please", "can", "we", "i"
    );

    private final Map<String, Integer> vocabIndex = new LinkedHashMap<>();
    private double[] idfWeights = new double[0];

    public void fit(List<String> documents) {
        Map<String, Integer> docFreq = new LinkedHashMap<>();
        int totalDocs = documents.size();

        for (String doc : documents) {
            Set<String> seen = new HashSet<>(tokenize(doc));
            for (String token : seen) {
                docFreq.merge(token, 1, Integer::sum);
            }
        }

        int idx = 0;
        List<Double> idfs = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : docFreq.entrySet()) {
            vocabIndex.put(entry.getKey(), idx++);
            double idf = Math.log((double) (totalDocs + 1) / (entry.getValue() + 1)) + 1.0;
            idfs.add(idf);
        }
        idfWeights = idfs.stream().mapToDouble(Double::doubleValue).toArray();
    }

    /**
     * Converts text into scaled TF-IDF integer counts for Smile DiscreteNaiveBayes.
     */
    public int[] transform(String text) {
        int[] vector = new int[vocabIndex.size()];
        List<String> tokens = tokenize(text);
        if (tokens.isEmpty()) {
            return vector;
        }

        Map<String, Integer> tf = new HashMap<>();
        for (String token : tokens) {
            tf.merge(token, 1, Integer::sum);
        }

        for (Map.Entry<String, Integer> entry : tf.entrySet()) {
            Integer idx = vocabIndex.get(entry.getKey());
            if (idx != null) {
                int weighted = (int) Math.max(1, Math.round(entry.getValue() * idfWeights[idx]));
                vector[idx] = weighted;
            }
        }
        return vector;
    }

    public List<String> topKeywords(String text, int limit) {
        List<String> tokens = tokenize(text);
        if (tokens.isEmpty()) {
            return List.of();
        }
        Map<String, Integer> tf = new HashMap<>();
        for (String token : tokens) {
            tf.merge(token, 1, Integer::sum);
        }
        return tf.entrySet().stream()
                .filter(e -> vocabIndex.containsKey(e.getKey()))
                .sorted((a, b) -> {
                    double scoreA = a.getValue() * idfWeights[vocabIndex.get(a.getKey())];
                    double scoreB = b.getValue() * idfWeights[vocabIndex.get(b.getKey())];
                    return Double.compare(scoreB, scoreA);
                })
                .limit(limit)
                .map(Map.Entry::getKey)
                .toList();
    }

    public int vocabularySize() {
        return vocabIndex.size();
    }

    public static List<String> tokenize(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        String cleaned = text.toLowerCase().replaceAll("[^a-z0-9\\s]", " ");
        String[] parts = cleaned.trim().split("\\s+");
        List<String> tokens = new ArrayList<>();
        for (String p : parts) {
            if (p.length() >= 2 && !STOP_WORDS.contains(p)) {
                tokens.add(p);
            }
        }
        return tokens;
    }
}
