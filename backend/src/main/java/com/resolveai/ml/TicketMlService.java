package com.resolveai.ml;

import com.resolveai.dto.MlDtos.ModelMetricsResponse;
import com.resolveai.dto.MlDtos.TriagePrediction;
import com.resolveai.model.TicketCategory;
import com.resolveai.model.TicketPriority;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import smile.classification.DiscreteNaiveBayes;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Pure Java ML auto-triage service using Smile Multinomial Naive Bayes + TF-IDF features.
 * Trains on an 80/20 split at startup and logs test accuracy & confusion matrix.
 */
@Service
public class TicketMlService {

    private static final Logger log = LoggerFactory.getLogger(TicketMlService.class);

    private record TicketRow(String text, TicketCategory category, TicketPriority priority) {}

    private TextVectorizer vectorizer;
    private DiscreteNaiveBayes categoryModel;
    private DiscreteNaiveBayes priorityModel;
    private ModelMetricsResponse metrics;

    @PostConstruct
    public void trainAndEvaluate() {
        List<TicketRow> rows = loadDataset("data/tickets_dataset.csv");
        Collections.shuffle(rows, new Random(42));

        int splitIdx = (int) (rows.size() * 0.8);
        List<TicketRow> trainRows = rows.subList(0, splitIdx);
        List<TicketRow> testRows = rows.subList(splitIdx, rows.size());

        this.vectorizer = new TextVectorizer();
        this.vectorizer.fit(trainRows.stream().map(TicketRow::text).toList());

        int[][] xTrain = new int[trainRows.size()][];
        int[] yCatTrain = new int[trainRows.size()];
        int[] yPriTrain = new int[trainRows.size()];

        for (int i = 0; i < trainRows.size(); i++) {
            xTrain[i] = vectorizer.transform(trainRows.get(i).text());
            yCatTrain[i] = trainRows.get(i).category().ordinal();
            yPriTrain[i] = trainRows.get(i).priority().ordinal();
        }

        int numCategories = TicketCategory.values().length;
        int numPriorities = TicketPriority.values().length;
        int vocabSize = vectorizer.vocabularySize();

        this.categoryModel = new DiscreteNaiveBayes(
                DiscreteNaiveBayes.Model.MULTINOMIAL, numCategories, vocabSize);
        this.categoryModel.update(xTrain, yCatTrain);

        this.priorityModel = new DiscreteNaiveBayes(
                DiscreteNaiveBayes.Model.MULTINOMIAL, numPriorities, vocabSize);
        this.priorityModel.update(xTrain, yPriTrain);

        // Evaluate on 20% unseen test split
        int catCorrect = 0;
        int priCorrect = 0;
        int[][] confusion = new int[numCategories][numCategories];

        for (TicketRow row : testRows) {
            int[] x = vectorizer.transform(row.text());
            int predCat = categoryModel.predict(x);
            int predPri = priorityModel.predict(x);

            int actualCat = row.category().ordinal();
            confusion[actualCat][predCat]++;
            if (predCat == actualCat) catCorrect++;
            if (predPri == row.priority().ordinal()) priCorrect++;
        }

        double catAcc = Math.round(((double) catCorrect / testRows.size()) * 1000.0) / 10.0;
        double priAcc = Math.round(((double) priCorrect / testRows.size()) * 1000.0) / 10.0;

        double sumPrecision = 0.0;
        double sumRecall = 0.0;
        for (int c = 0; c < numCategories; c++) {
            int tp = confusion[c][c];
            int colSum = 0;
            int rowSum = 0;
            for (int k = 0; k < numCategories; k++) {
                colSum += confusion[k][c];
                rowSum += confusion[c][k];
            }
            sumPrecision += colSum > 0 ? (double) tp / colSum : 0.0;
            sumRecall += rowSum > 0 ? (double) tp / rowSum : 0.0;
        }
        double macroPrecision = Math.round((sumPrecision / numCategories) * 1000.0) / 10.0;
        double macroRecall = Math.round((sumRecall / numCategories) * 1000.0) / 10.0;

        List<String> catLabels = Arrays.stream(TicketCategory.values()).map(Enum::name).toList();

        this.metrics = new ModelMetricsResponse(
                "Smile Multinomial Naive Bayes (TF-IDF)",
                rows.size(),
                trainRows.size(),
                testRows.size(),
                vocabSize,
                catAcc,
                priAcc,
                macroPrecision,
                macroRecall,
                catLabels,
                confusion
        );

        log.info("Smile ML trained on {} rows (80/20 split): Category Accuracy={}%, Priority Accuracy={}%, Vocab={}",
                rows.size(), catAcc, priAcc, vocabSize);
    }

    public TriagePrediction predict(String title, String description) {
        String combined = (title != null ? title : "") + " " + (description != null ? description : "");
        int[] x = vectorizer.transform(combined);

        double[] catPosteriors = new double[TicketCategory.values().length];
        int catIdx = categoryModel.predict(x, catPosteriors);

        double[] priPosteriors = new double[TicketPriority.values().length];
        int priIdx = priorityModel.predict(x, priPosteriors);

        TicketCategory category = (catIdx >= 0 && catIdx < TicketCategory.values().length)
                ? TicketCategory.values()[catIdx]
                : TicketCategory.GENERAL;
        double catConf = (catIdx >= 0 && catIdx < catPosteriors.length && !Double.isNaN(catPosteriors[catIdx]))
                ? Math.round(catPosteriors[catIdx] * 1000.0) / 10.0
                : 0.0;

        TicketPriority priority = (priIdx >= 0 && priIdx < TicketPriority.values().length)
                ? TicketPriority.values()[priIdx]
                : TicketPriority.MEDIUM;
        double priConf = (priIdx >= 0 && priIdx < priPosteriors.length && !Double.isNaN(priPosteriors[priIdx]))
                ? Math.round(priPosteriors[priIdx] * 1000.0) / 10.0
                : 0.0;

        return new TriagePrediction(
                category,
                catConf,
                priority,
                priConf,
                vectorizer.topKeywords(combined, 3)
        );
    }

    public ModelMetricsResponse getMetrics() {
        return metrics;
    }

    private List<TicketRow> loadDataset(String classpathLocation) {
        List<TicketRow> rows = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource(classpathLocation).getInputStream(), StandardCharsets.UTF_8))) {
            String line = reader.readLine(); // skip header
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] parts = line.split(",");
                if (parts.length >= 3) {
                    String text = parts[0].trim();
                    TicketCategory cat = TicketCategory.valueOf(parts[1].trim());
                    TicketPriority pri = TicketPriority.valueOf(parts[2].trim());
                    rows.add(new TicketRow(text, cat, pri));
                }
            }
        } catch (Exception e) {
            throw new IllegalStateException("Failed to load ML dataset: " + classpathLocation, e);
        }
        return rows;
    }
}
