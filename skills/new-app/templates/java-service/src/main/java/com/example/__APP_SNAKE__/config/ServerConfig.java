package com.example.{{APP_SNAKE}}.config;

import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Tomcat timeouts. Header read and idle timeouts are set in application.properties; this adds the
 * 15s body-read timeout, which has no Boot property. Tomcat has no separate response-write
 * timeout: socket writes are bounded by the same connection timeout.
 */
@Configuration(proxyBeanMethods = false)
class ServerConfig {

    @Bean
    WebServerFactoryCustomizer<TomcatServletWebServerFactory> tomcatTimeouts() {
        return factory -> factory.addConnectorCustomizers(connector -> {
            connector.setProperty("disableUploadTimeout", "false");
            connector.setProperty("connectionUploadTimeout", "15000");
        });
    }
}
