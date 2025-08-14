package com.example.chatws.service;

import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.Set;
import java.util.concurrent.ConcurrentSkipListSet;

@Service
public class ChannelService {
    private final Set<String> channels = new ConcurrentSkipListSet<>(String::compareToIgnoreCase);

    public ChannelService() {
        channels.add("general");
        channels.add("random");
        channels.add("soporte");
    }

    public Set<String> list(){ return Collections.unmodifiableSet(channels); }
    public boolean add(String name){ return channels.add(sanitize(name)); }
    public boolean remove(String name){ return channels.remove(sanitize(name)); }

    private String sanitize(String name) {
        return name == null ? "" : name.trim().toLowerCase().replaceAll("[^a-z0-9-_]", "-");
    }

    public boolean exists(String name){ return channels.contains(sanitize(name)); }
}
