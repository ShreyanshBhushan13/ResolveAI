package com.resolveai.controller;

import com.resolveai.dto.AuthDtos.*;
import com.resolveai.model.User;
import com.resolveai.service.AuthService;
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
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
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
