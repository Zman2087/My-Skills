package com.example.{{APP_SNAKE}};

import java.util.Arrays;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;

/**
 * Entry point. {@code java -jar app.jar} serves HTTP; {@code java -jar app.jar migrate} applies the
 * database migrations and exits (used by {@code make migrate} and deploy jobs).
 */
@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        if (Arrays.asList(args).contains("migrate")) {
            var app = new SpringApplicationBuilder(Application.class)
                    .web(WebApplicationType.NONE)
                    .properties("app.mode=migrate")
                    .build();
            System.exit(SpringApplication.exit(app.run(args)));
        }
        SpringApplication.run(Application.class, args);
    }
}
