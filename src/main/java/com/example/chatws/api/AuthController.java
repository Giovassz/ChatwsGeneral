package com.example.chatws.api;

import com.example.chatws.api.dto.AuthDtos.*;
import com.example.chatws.security.JwtUtil;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthenticationManager authManager;
    private final JwtUtil jwt;
    private final InMemoryUserDetailsManager users; // demo en memoria
    private final PasswordEncoder encoder;

    public AuthController(AuthenticationManager authManager,
                          JwtUtil jwt,
                          InMemoryUserDetailsManager users,
                          PasswordEncoder encoder) {
        this.authManager = authManager;
        this.jwt = jwt;
        this.users = users;
        this.encoder = encoder;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest r) {
        final String username = r.getUsername() == null ? "" : r.getUsername().trim();
        final String password = r.getPassword();

        if (username.isBlank()) return ResponseEntity.badRequest().body("Usuario requerido");
        if (users.userExists(username)) return ResponseEntity.badRequest().body("Usuario ya existe");

        users.createUser(
                User.withUsername(username)
                        .password(encoder.encode(password))
                        .roles("USER")
                        .build()
        );
        String token = jwt.generateToken(username);
        return ResponseEntity.ok(new TokenResponse(token));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest r) {
        try {
            final String username = r.getUsername() == null ? "" : r.getUsername().trim();
            final String password = r.getPassword();

            authManager.authenticate(
                    new UsernamePasswordAuthenticationToken(username, password)
            );
            String token = jwt.generateToken(username);
            return ResponseEntity.ok(new TokenResponse(token));
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(401).body("Credenciales inválidas");
        } catch (Exception e) {
            throw new AuthenticationServiceException("Error de autenticación", e);
        }
    }
}
