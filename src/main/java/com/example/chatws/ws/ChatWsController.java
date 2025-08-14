package com.example.chatws.ws;

import com.example.chatws.model.ChatMessage;
import com.example.chatws.service.ChatService;
import com.example.chatws.service.ChannelService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;

@Controller
public class ChatWsController {

    private final SimpMessagingTemplate template;
    private final ChatService chatService;
    private final ChannelService channelService; // NUEVO

    public ChatWsController(SimpMessagingTemplate template,
                            ChatService chatService,
                            ChannelService channelService) {
        this.template = template;
        this.chatService = chatService;
        this.channelService = channelService;
    }

    @MessageMapping("/chat.send/{room}") // cliente envía a /app/chat.send/{room}
    public void send(@DestinationVariable String room,
                     @Payload ChatMessage msg,
                     Principal principal) {
        // Asegura que el canal exista
        if (!channelService.exists(room)) {
            channelService.add(room);
        }

        msg.setRoom(room);
        if (msg.getType() == null) msg.setType(ChatMessage.Type.CHAT);
        msg.setTimestamp(Instant.now());

        // Si hay usuario autenticado, úsalo como sender
        if (principal != null && (msg.getSender() == null || msg.getSender().isBlank())) {
            msg.setSender(principal.getName());
        }
        if (msg.getSender() == null || msg.getSender().isBlank()) {
            msg.setSender("anon");
        }

        chatService.addMessage(msg);
        template.convertAndSend("/topic/room/" + room, msg);
    }

    @MessageMapping("/chat.join/{room}") // cliente envía a /app/chat.join/{room}
    public void join(@DestinationVariable String room,
                     @Payload ChatMessage msg,
                     Principal principal) {
        // Asegura que el canal exista
        if (!channelService.exists(room)) {
            channelService.add(room);
        }

        msg.setRoom(room);
        msg.setType(ChatMessage.Type.JOIN);
        msg.setTimestamp(Instant.now());

        if (principal != null && (msg.getSender() == null || msg.getSender().isBlank())) {
            msg.setSender(principal.getName());
        }
        if (msg.getSender() == null || msg.getSender().isBlank()) {
            msg.setSender("anon");
        }
        if (msg.getContent() == null || msg.getContent().isBlank()) {
            msg.setContent(msg.getSender() + " se unió");
        }

        chatService.addMessage(msg);
        template.convertAndSend("/topic/room/" + room, msg);
    }
}
