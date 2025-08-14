package com.example.chatws.security;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;

@Component
public class WsJwtChannelInterceptor implements ChannelInterceptor {

    private final JwtUtil jwt;
    private final UserDetailsService users;

    public WsJwtChannelInterceptor(JwtUtil jwt, UserDetailsService users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        var acc = StompHeaderAccessor.wrap(message);
        if (StompCommand.CONNECT.equals(acc.getCommand())) {
            String bearer = firstHeader(acc, "Authorization");
            if (bearer == null) bearer = firstHeader(acc, "authorization");
            if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
                String token = bearer.substring(7);
                try {
                    String username = jwt.validateAndGetUsername(token);
                    var user = users.loadUserByUsername(username);
                    var auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
                    acc.setUser(auth);
                } catch (Exception ignored) {
                    // token inválido -> conexión anónima
                }
            }
        }
        return message;
    }

    private static String firstHeader(StompHeaderAccessor acc, String name) {
        List<String> vals = acc.getNativeHeader(name);
        return (vals != null && !vals.isEmpty()) ? vals.get(0) : null;
    }
}
