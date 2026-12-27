package com.resolveai.controller;

import com.resolveai.dto.MlDtos.*;
import com.resolveai.ml.TicketMlService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ml")
public class MlController {

    private final TicketMlService ticketMlService;

    public MlController(TicketMlService ticketMlService) {
        this.ticketMlService = ticketMlService;
    }

    @GetMapping("/metrics")
    public ModelMetricsResponse getMetrics() {
        return ticketMlService.getMetrics();
    }

    @PostMapping("/predict")
    public TriagePrediction predict(@RequestBody PredictRequest request) {
        return ticketMlService.predict(request.title(), request.description());
    }
}
