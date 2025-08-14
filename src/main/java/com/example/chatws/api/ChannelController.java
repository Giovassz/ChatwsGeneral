package com.example.chatws.api;

import com.example.chatws.service.ChannelService;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Set;

@RestController @RequestMapping("/api/channels") @CrossOrigin(origins = "*")
public class ChannelController {

    private final ChannelService channels;

    public ChannelController(ChannelService channels) { this.channels = channels; }

    @GetMapping
    public Set<String> list(){ return channels.list(); }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, @NotBlank String> body) {
        String name = body.get("name");
        if (name == null || name.isBlank()) return ResponseEntity.badRequest().body("name requerido");
        boolean ok = channels.add(name);
        return ok ? ResponseEntity.ok(Map.of("ok", true, "name", name))
                : ResponseEntity.status(409).body("El canal ya existe");
    }

    @DeleteMapping("/{name}")
    public ResponseEntity<?> delete(@PathVariable String name) {
        boolean ok = channels.remove(name);
        return ok ? ResponseEntity.noContent().build()
                : ResponseEntity.notFound().build();
    }
}
