package com.example.{{APP_SNAKE}}.config;

import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Runs only in {@code migrate} mode (see {@code Application}): applies pending migrations. */
@Component
@ConditionalOnProperty(name = "app.mode", havingValue = "migrate")
class MigrateRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MigrateRunner.class);
    private final DataSource dataSource;

    MigrateRunner(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        var result = DatabaseConfig.flyway(dataSource).migrate();
        log.atInfo()
                .addKeyValue("applied", result.migrationsExecuted)
                .addKeyValue("schema_version", result.targetSchemaVersion)
                .log("migrations applied");
    }
}
