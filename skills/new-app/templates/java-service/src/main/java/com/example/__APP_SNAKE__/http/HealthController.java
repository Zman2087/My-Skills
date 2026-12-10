package com.example.{{APP_SNAKE}}.http;

import com.example.{{APP_SNAKE}}.config.AppConfig;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Liveness, readiness and build information. */
@RestController
class HealthController {

    private final ReadinessProbe readiness;
    private final AppConfig config;

    HealthController(ReadinessProbe readiness, AppConfig config) {
        this.readiness = readiness;
        this.config = config;
    }

    @GetMapping("/healthz")
    Map<String, String> healthz() {
        return Map.of("status", "ok");
    }

    @GetMapping("/readyz")
    Map<String, String> readyz() {
        if (!readiness.isReady()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "database is not reachable");
        }
        return Map.of("status", "ok");
    }

    @GetMapping("/version")
    Map<String, String> version() {
        return Map.of("version", config.version(), "commit", config.gitCommit());
    }
}
