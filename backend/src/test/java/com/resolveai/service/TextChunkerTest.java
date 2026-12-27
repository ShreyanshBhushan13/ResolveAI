package com.resolveai.service;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class TextChunkerTest {

    @Test
    void splitsLongTextWithOverlap() {
        TextChunker chunker = new TextChunker(120, 30);
        String text = "WireGuard VPN disconnects every five minutes on Windows 11 due to DNS timeout. "
                + "Open Windows Network Adapters and disable IPv6 on the tunnel interface. "
                + "Then set PersistentKeepalive to 25 and flush DNS cache via ipconfig flushdns.";

        List<String> chunks = chunker.chunk(text);
        assertTrue(chunks.size() >= 2, "Expected multiple overlapping chunks");
        for (String c : chunks) {
            assertTrue(c.length() <= 125, "Chunk should respect size limit");
        }
    }

    @Test
    void handlesBlankAndShortInputs() {
        TextChunker chunker = new TextChunker(600, 100);
        assertTrue(chunker.chunk("   ").isEmpty());
        assertEquals(List.of("Short text"), chunker.chunk("Short text"));
    }
}
