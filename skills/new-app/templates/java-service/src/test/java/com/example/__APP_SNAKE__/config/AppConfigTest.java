package com.example.{{APP_SNAKE}}.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class AppConfigTest {

    @Test
    void parsesPostgresUrlIntoJdbcSettings() {
        var db = AppConfig.parseDatabaseUrl("postgres://app:p%40ss@db.internal:6543/notes?sslmode=require");
        assertThat(db.jdbcUrl()).isEqualTo("jdbc:postgresql://db.internal:6543/notes?sslmode=require");
        assertThat(db.username()).isEqualTo("app");
        assertThat(db.password()).isEqualTo("p@ss");
        assertThat(db.toString()).doesNotContain("p@ss");
    }

    @Test
    void appliesDefaults() {
        var config = AppConfig.from(new MockEnvironment().withProperty("DATABASE_URL", "postgresql://h/db"));
        assertThat(config.port()).isEqualTo(8080);
        assertThat(config.logLevel()).isEqualTo("info");
        assertThat(config.appEnv()).isEqualTo("dev");
        assertThat(config.version()).isEqualTo("0.0.0-dev");
        assertThat(config.gitCommit()).isEqualTo("unknown");
        assertThat(config.database().jdbcUrl()).isEqualTo("jdbc:postgresql://h:5432/db");
    }

    @Test
    void reportsEveryInvalidValue() {
        var env = new MockEnvironment()
                .withProperty("PORT", "http")
                .withProperty("LOG_LEVEL", "loud")
                .withProperty("APP_ENV", "staging")
                .withProperty("DATABASE_URL", "mysql://h/db");
        assertThatThrownBy(() -> AppConfig.from(env))
                .hasMessageContainingAll("PORT", "LOG_LEVEL", "APP_ENV", "DATABASE_URL");
    }

    @Test
    void requiresDatabaseUrl() {
        assertThatThrownBy(() -> AppConfig.from(new MockEnvironment()))
                .hasMessageContaining("DATABASE_URL is required");
    }
}
