package com.resolveai.service;

import java.util.List;

public interface EmbeddingService {
    List<Double> embed(String text);
}
