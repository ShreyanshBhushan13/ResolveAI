package com.resolveai.security;

import com.resolveai.model.Role;
import com.resolveai.model.User;
import com.resolveai.repository.UserRepository;
import com.resolveai.service.AuthService;
import com.resolveai.service.LoginAttemptService;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AuthSecurityEdgesTest {

    @Test
    void googleLoginRejectsWhenClientIdMissing() {
        UserRepository userRepo = mock(UserRepository.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        JwtService jwtService = mock(JwtService.class);
        LoginAttemptService attempts = new LoginAttemptService(mock(org.springframework.beans.factory.ObjectProvider.class));

        AuthService authService = new AuthService(
                userRepo, encoder, jwtService, attempts, RestClient.builder(), "");

        assertThrows(IllegalStateException.class, () -> authService.googleLogin("fake-id-token"));
    }

    @Test
    void googleLoginRejectsMismatchedAudience() {
        UserRepository userRepo = mock(UserRepository.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        JwtService jwtService = mock(JwtService.class);
        LoginAttemptService attempts = new LoginAttemptService(mock(org.springframework.beans.factory.ObjectProvider.class));

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://oauth2.googleapis.com/tokeninfo?id_token=test-token"))
                .andRespond(withSuccess(
                        "{\"email\":\"admin@resolveai.io\",\"email_verified\":true,\"aud\":\"wrong-client-id.apps.googleusercontent.com\"}",
                        MediaType.APPLICATION_JSON));

        when(userRepo.findByEmail("admin@resolveai.io"))
                .thenReturn(Optional.of(new User("Admin", "admin@resolveai.io", "hash", Role.ADMIN)));

        AuthService authService = new AuthService(
                userRepo, encoder, jwtService, attempts, builder, "expected-client-id.apps.googleusercontent.com");

        SecurityException ex = assertThrows(SecurityException.class, () -> authService.googleLogin("test-token"));
        assertTrue(ex.getMessage().contains("audience"));
        server.verify();
    }
}
