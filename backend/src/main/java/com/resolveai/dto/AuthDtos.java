package com.resolveai.dto;

import com.resolveai.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 100) String name,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 100) String password,
            Role role
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record UserInfo(Long id, String name, String email, Role role) {}

    public record AuthResponse(String token, UserInfo user, boolean pendingApproval, String message) {
        public AuthResponse(String token, UserInfo user) {
            this(token, user, false, null);
        }
    }
}
