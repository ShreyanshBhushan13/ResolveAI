package com.resolveai.ml;

import com.resolveai.model.TicketCategory;
import com.resolveai.model.TicketPriority;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TicketMlServiceTest {

    @Test
    void trainsWithHighAccuracyAndPredictsCorrectly() {
        TicketMlService ml = new TicketMlService();
        ml.trainAndEvaluate();

        var metrics = ml.getMetrics();
        assertNotNull(metrics);
        assertTrue(metrics.totalSamples() >= 500);
        assertTrue(metrics.categoryAccuracy() >= 85.0,
                "Expected category accuracy >= 85%, got " + metrics.categoryAccuracy());
        assertTrue(metrics.priorityAccuracy() >= 80.0,
                "Expected priority accuracy >= 80%, got " + metrics.priorityAccuracy());
        assertNotNull(metrics.perClassMetrics());
        assertEquals(TicketCategory.values().length, metrics.perClassMetrics().size());
        assertTrue(metrics.perClassMetrics().stream().allMatch(m -> m.testSamples() > 0));

        var vpnPred = ml.predict(
                "VPN keeps disconnecting every 5 minutes",
                "WireGuard tunnel drops with DNS timeout on Windows 11");
        assertEquals(TicketCategory.NETWORK, vpnPred.predictedCategory());
        assertTrue(
                vpnPred.predictedPriority() == TicketPriority.CRITICAL
                        || vpnPred.predictedPriority() == TicketPriority.HIGH
        );

        var billingPred = ml.predict(
                "Duplicate CGST tax on invoice PDF",
                "Customer charged twice on credit card for monthly subscription");
        assertEquals(TicketCategory.BILLING, billingPred.predictedCategory());

        var unknownPred = ml.predict("xdddddd", "xxxxxxxxzxxxxxxxxxxxxxxxx");
        assertEquals(TicketCategory.GENERAL, unknownPred.predictedCategory());
        assertEquals(TicketPriority.MEDIUM, unknownPred.predictedPriority());
    }
}
