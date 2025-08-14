package com.example.chatws.api;

import com.example.chatws.model.ChatMessage;
import com.example.chatws.service.ChatService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class ChatRestController {

    private final ChatService chatService;

    public ChatRestController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/rooms")
    public Set<String> rooms() {
        return chatService.listRooms();
    }

    @GetMapping("/messages")
    public List<ChatMessage> messages(@RequestParam String room,
                                      @RequestParam(defaultValue = "50") int limit) {
        return chatService.getLastMessages(room, limit);
    }
}
