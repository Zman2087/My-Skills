package com.example.{{APP_SNAKE}}.http;

/** Reports whether the service's dependencies (the database) are reachable. */
@FunctionalInterface
public interface ReadinessProbe {
    boolean isReady();
}
