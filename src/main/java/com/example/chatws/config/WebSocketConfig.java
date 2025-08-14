package com.example.chatws.config;

import com.example.chatws.security.WsJwtChannelInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.*;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final WsJwtChannelInterceptor wsJwtChannelInterceptor;

    public WebSocketConfig(WsJwtChannelInterceptor wsJwtChannelInterceptor) {
        this.wsJwtChannelInterceptor = wsJwtChannelInterceptor;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // WebSocket nativo (por si lo usas sin SockJS)
        registry.addEndpoint("/ws-chat").setAllowedOriginPatterns("*");
        // SockJS para el frontend
        registry.addEndpoint("/ws-chat-sock").setAllowedOriginPatterns("*").withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Cliente envía a /app/...
        registry.setApplicationDestinationPrefixes("/app");
        // Servidor publica en /topic/...
        registry.enableSimpleBroker("/topic");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // 🔐 Aquí se inyecta el JWT de los headers STOMP (CONNECT)
        registration.interceptors(wsJwtChannelInterceptor);
    }
}
