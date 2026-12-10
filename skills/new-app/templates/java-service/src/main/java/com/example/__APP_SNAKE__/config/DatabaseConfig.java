package com.example.{{APP_SNAKE}}.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.time.Clock;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Wiring for configuration, the connection pool and shared infrastructure beans. */
@Configuration(proxyBeanMethods = false)
public class DatabaseConfig {

    /** Every SQL statement is cancelled by Postgres after this long. */
    static final int STATEMENT_TIMEOUT_MS = 5_000;

    @Bean
    AppConfig appConfig(Environment env) {
        return AppConfig.from(env);
    }

    @Bean(destroyMethod = "close")
    HikariDataSource dataSource(AppConfig config) {
        HikariConfig hikari = new HikariConfig();
        hikari.setJdbcUrl(config.database().jdbcUrl());
        hikari.setUsername(config.database().username());
        hikari.setPassword(config.database().password());
        hikari.setMaximumPoolSize(10);
        hikari.setConnectionTimeout(3_000);
        hikari.setValidationTimeout(2_000);
        // Start even when the database is down; /readyz reports it until it is reachable.
        hikari.setInitializationFailTimeout(-1);
        hikari.addDataSourceProperty("options", "-c statement_timeout=" + STATEMENT_TIMEOUT_MS);
        hikari.setPoolName("db");
        return new HikariDataSource(hikari);
    }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) {
        return JdbcClient.create(dataSource);
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    /**
     * Flyway reads {@code migrations/NNNN_name.up.sql} (packaged as {@code classpath:db/migration}).
     * {@code .down.sql} files are ignored by Flyway and kept for manual local rollbacks.
     */
    public static Flyway flyway(DataSource dataSource) {
        return Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .sqlMigrationPrefix("")
                .sqlMigrationSeparator("_")
                .sqlMigrationSuffixes(".up.sql")
                .load();
    }
}
