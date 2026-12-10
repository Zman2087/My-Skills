package com.example.{{APP_SNAKE}}.postgres;

import com.example.{{APP_SNAKE}}.http.ReadinessProbe;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Ready when a connection can be borrowed and validated within two seconds. */
@Component
public class DatabaseReadiness implements ReadinessProbe {

    private static final Logger log = LoggerFactory.getLogger(DatabaseReadiness.class);
    private static final int TIMEOUT_SECONDS = 2;

    private final DataSource dataSource;

    public DatabaseReadiness(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public boolean isReady() {
        var ping = CompletableFuture.supplyAsync(this::ping, Thread::startVirtualThread);
        try {
            return ping.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } catch (ExecutionException | TimeoutException e) {
            log.warn("database not ready: {}", e.getClass().getSimpleName());
            return false;
        }
    }

    private boolean ping() {
        try (Connection connection = dataSource.getConnection()) {
            return connection.isValid(TIMEOUT_SECONDS);
        } catch (SQLException e) {
            log.warn("database ping failed: {}", e.getMessage());
            return false;
        }
    }
}
