package com.example.chatws.model;

import java.time.Instant;

public class ChatMessage {
    public enum Type { CHAT, JOIN, LEAVE }

    private Type type;
    private String room;
    private String sender;
    private String content;
    private Instant timestamp;

    public ChatMessage() {}

    public ChatMessage(Type type, String room, String sender, String content, Instant timestamp) {
        this.type = type;
        this.room = room;
        this.sender = sender;
        this.content = content;
        this.timestamp = timestamp;
    }

    public Type getType() { return type; }
    public void setType(Type type) { this.type = type; }
    public String getRoom() { return room; }
    public void setRoom(String room) { this.room = room; }
    public String getSender() { return sender; }
    public void setSender(String sender) { this.sender = sender; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public Instant getTimestamp() { return timestamp; }
    public void setTimestamp(Instant timestamp) { this.timestamp = timestamp; }
}
