package com.example.{{APP_SNAKE}}.config;

import java.net.URI;
import java.net.URISyntaxException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.core.env.Environment;

/**
 * Configuration read from environment variables and validated at start-up. A bad value stops the
 * process with a message naming every problem.
 */
public record AppConfig(int port, String logLevel, String appEnv, Database database, String version, String gitCommit) {

    private static final Set<String> LOG_LEVELS = Set.of("trace", "debug", "info", "warn", "error");
    private static final Set<String> APP_ENVS = Set.of("dev", "test", "prod");

    /** JDBC settings derived from {@code DATABASE_URL}. */
    public record Database(String jdbcUrl, String username, String password) {
        @Override
        public String toString() {
            return "Database[jdbcUrl=" + jdbcUrl + ", username=" + username + ", password=***]";
        }
    }

    public static AppConfig from(Environment env) {
        List<String> errors = new ArrayList<>();
        int port = parsePort(env.getProperty("PORT", "8080"), errors);
        String logLevel = env.getProperty("LOG_LEVEL", "info").toLowerCase(Locale.ROOT);
        if (!LOG_LEVELS.contains(logLevel)) {
            errors.add("LOG_LEVEL must be one of " + LOG_LEVELS);
        }
        String appEnv = env.getProperty("APP_ENV", "dev");
        if (!APP_ENVS.contains(appEnv)) {
            errors.add("APP_ENV must be one of " + APP_ENVS);
        }
        Database database = null;
        String databaseUrl = env.getProperty("DATABASE_URL", "");
        if (databaseUrl.isBlank()) {
            errors.add("DATABASE_URL is required (postgres://user:password@host:5432/dbname)");
        } else {
            try {
                database = parseDatabaseUrl(databaseUrl);
            } catch (IllegalArgumentException e) {
                errors.add("DATABASE_URL is invalid: " + e.getMessage());
            }
        }
        if (!errors.isEmpty()) {
            throw new IllegalStateException("Invalid configuration: " + String.join("; ", errors));
        }
        return new AppConfig(
                port,
                logLevel,
                appEnv,
                database,
                env.getProperty("VERSION", "0.0.0-dev"),
                env.getProperty("GIT_COMMIT", "unknown"));
    }

    private static int parsePort(String raw, List<String> errors) {
        try {
            int port = Integer.parseInt(raw);
            if (port >= 1 && port <= 65535) {
                return port;
            }
        } catch (NumberFormatException e) {
            // reported below
        }
        errors.add("PORT must be an integer between 1 and 65535");
        return 0;
    }

    /**
     * Accepts {@code postgres://user:pass@host:port/db?params} (the format every template uses) and
     * turns it into a JDBC URL plus credentials. Percent-encode special characters in the password.
     */
    static Database parseDatabaseUrl(String raw) {
        URI uri;
        try {
            uri = new URI(raw);
        } catch (URISyntaxException e) {
            throw new IllegalArgumentException("not a URL", e);
        }
        String scheme = uri.getScheme();
        if (!"postgres".equals(scheme) && !"postgresql".equals(scheme)) {
            throw new IllegalArgumentException("scheme must be postgres:// or postgresql://");
        }
        if (uri.getHost() == null || uri.getPath() == null || uri.getPath().length() < 2) {
            throw new IllegalArgumentException("host and database name are required");
        }
        String username = null;
        String password = null;
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null) {
            int colon = userInfo.indexOf(':');
            username = decode(colon < 0 ? userInfo : userInfo.substring(0, colon));
            password = colon < 0 ? null : decode(userInfo.substring(colon + 1));
        }
        int port = uri.getPort() == -1 ? 5432 : uri.getPort();
        String query = uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery();
        String jdbcUrl = "jdbc:postgresql://" + uri.getHost() + ":" + port + uri.getRawPath() + query;
        return new Database(jdbcUrl, username, password);
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }

    @Override
    public String toString() {
        return "AppConfig[port=" + port + ", logLevel=" + logLevel + ", appEnv=" + appEnv + ", database=" + database
                + ", version=" + version + ", gitCommit=" + gitCommit + "]";
    }
}
