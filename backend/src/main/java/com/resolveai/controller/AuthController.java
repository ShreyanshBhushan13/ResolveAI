package com.resolveai.controller;

import com.resolveai.dto.AuthDtos.*;
import com.resolveai.model.User;
import com.resolveai.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        String forwarded = httpRequest.getHeader("X-Forwarded-For");
        String clientIp = (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : httpRequest.getRemoteAddr();
        return authService.login(request, clientIp);
    }

    @PostMapping("/google")
    public AuthResponse googleLogin(@RequestBody java.util.Map<String, String> body) {
        return authService.googleLogin(body.get("idToken"));
    }

    @GetMapping("/me")
    public UserInfo me(@AuthenticationPrincipal User user) {
        return authService.toUserInfo(user);
    }
}
