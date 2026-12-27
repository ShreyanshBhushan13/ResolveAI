package com.resolveai.dto;

import com.resolveai.model.TicketCategory;
import com.resolveai.model.TicketPriority;
import java.util.List;

public class MlDtos {
    public record PredictRequest(String title, String description) {}

    public record TriagePrediction(
            TicketCategory predictedCategory,
            double categoryConfidence,
            TicketPriority predictedPriority,
            double priorityConfidence,
            List<String> topKeywords
    ) {}

    public record ClassMetric(
            String label,
            int totalSamples,
            int testSamples,
            double precision,
            double recall
    ) {}

    public record ModelMetricsResponse(
            String algorithm,
            int totalSamples,
            int trainSamples,
            int testSamples,
            int vocabularySize,
            double categoryAccuracy,
            double priorityAccuracy,
            double macroPrecision,
            double macroRecall,
            List<String> categoryLabels,
            int[][] categoryConfusionMatrix,
            List<ClassMetric> perClassMetrics
    ) {}
}
