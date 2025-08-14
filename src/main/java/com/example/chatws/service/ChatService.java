package com.example.chatws.service;

import com.example.chatws.model.ChatMessage;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class ChatService {
    private final Map<String, List<ChatMessage>> messagesByRoom = new ConcurrentHashMap<>();

    public List<ChatMessage> getLastMessages(String room, int limit) {
        var list = messagesByRoom.getOrDefault(room, List.of());
        int from = Math.max(0, list.size() - limit);
        return list.subList(from, list.size());
    }

    public void addMessage(ChatMessage msg) {
        messagesByRoom.computeIfAbsent(msg.getRoom(), k -> new CopyOnWriteArrayList<>()).add(msg);
    }

    public Set<String> listRooms() { return messagesByRoom.keySet(); }
}
