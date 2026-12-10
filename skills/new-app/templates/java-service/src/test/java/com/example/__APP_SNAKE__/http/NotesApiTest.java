package com.example.{{APP_SNAKE}}.http;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.{{APP_SNAKE}}.notes.InMemoryNotesRepository;
import com.example.{{APP_SNAKE}}.notes.NotesRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** End-to-end HTTP tests through the full filter chain, with the database replaced by a fake. */
@SpringBootTest(
        properties = {"DATABASE_URL=postgres://test:test@localhost:1/test", "VERSION=1.2.3", "GIT_COMMIT=abc123"})
@AutoConfigureMockMvc
class NotesApiTest {

    private static final String PROBLEM = "application/problem+json";
    private static final AtomicBoolean READY = new AtomicBoolean(true);

    @TestConfiguration
    static class Fakes {
        @Bean
        @Primary
        InMemoryNotesRepository inMemoryNotesRepository() {
            return new InMemoryNotesRepository();
        }

        @Bean
        @Primary
        ReadinessProbe fakeReadiness() {
            return READY::get;
        }
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    NotesRepository repository;

    @BeforeEach
    void reset() {
        ((InMemoryNotesRepository) repository).clear();
        READY.set(true);
    }

    private String createNote(String title) throws Exception {
        String json = mvc.perform(post("/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"body\":\"b\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return JsonPath.read(json, "$.id");
    }

    private static void expectProblem(ResultActions result, int status, String instance) throws Exception {
        result.andExpect(status().is(status))
                .andExpect(content().contentTypeCompatibleWith(PROBLEM))
                .andExpect(jsonPath("$.type", notNullValue()))
                .andExpect(jsonPath("$.title", notNullValue()))
                .andExpect(jsonPath("$.status").value(status))
                .andExpect(jsonPath("$.detail", notNullValue()))
                .andExpect(jsonPath("$.instance").value(instance));
    }

    @Test
    void healthzIsOk() throws Exception {
        mvc.perform(get("/healthz"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void readyzReflectsDatabase() throws Exception {
        mvc.perform(get("/readyz"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
        READY.set(false);
        expectProblem(mvc.perform(get("/readyz")), 503, "/readyz");
    }

    @Test
    void versionComesFromEnv() throws Exception {
        mvc.perform(get("/version"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value("1.2.3"))
                .andExpect(jsonPath("$.commit").value("abc123"));
    }

    @Test
    void createReturnsLocationAndNote() throws Exception {
        mvc.perform(post("/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hello\",\"body\":\"World\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", matchesPattern("/v1/notes/[0-9a-f-]{36}")))
                .andExpect(jsonPath("$.title").value("Hello"))
                .andExpect(jsonPath("$.body").value("World"))
                .andExpect(jsonPath("$.created_at", matchesPattern(".*Z$")))
                .andExpect(jsonPath("$.updated_at", notNullValue()));
    }

    @Test
    void createWithInvalidFieldsIs422WithErrors() throws Exception {
        var result = mvc.perform(post("/v1/notes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"\",\"body\":\"" + "x".repeat(10_001) + "\"}"));
        expectProblem(result, 422, "/v1/notes");
        result.andExpect(jsonPath("$.type").value("https://example.com/problems/validation-error"))
                .andExpect(jsonPath("$.errors", hasSize(2)))
                .andExpect(jsonPath("$.errors[?(@.field == 'title')].message", notNullValue()))
                .andExpect(jsonPath("$.errors[?(@.field == 'body')].message", notNullValue()));
    }

    @Test
    void whitespaceTitleIsRejectedByServiceRules() throws Exception {
        var result = mvc.perform(
                post("/v1/notes").contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"   \"}"));
        expectProblem(result, 422, "/v1/notes");
    }

    @Test
    void malformedJsonIs400() throws Exception {
        expectProblem(
                mvc.perform(post("/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":")),
                400,
                "/v1/notes");
    }

    @Test
    void oversizedBodyIs413() throws Exception {
        byte[] big = new byte[1024 * 1024 + 1];
        expectProblem(
                mvc.perform(post("/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(big)),
                413,
                "/v1/notes");
    }

    @Test
    void getUpdateDeleteLifecycle() throws Exception {
        String id = createNote("First");
        String path = "/v1/notes/" + id;

        mvc.perform(get(path))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id));

        mvc.perform(patch(path).contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"Renamed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.body").value("b"));

        expectProblem(
                mvc.perform(patch(path).contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"\"}")),
                422,
                path);

        mvc.perform(delete(path)).andExpect(status().isNoContent());
        expectProblem(mvc.perform(get(path)), 404, path);
        expectProblem(mvc.perform(delete(path)), 404, path);
        expectProblem(
                mvc.perform(patch(path).contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"x\"}")),
                404,
                path);
    }

    @Test
    void malformedIdIs404() throws Exception {
        expectProblem(mvc.perform(get("/v1/notes/not-a-uuid")), 404, "/v1/notes/not-a-uuid");
    }

    @Test
    void listPaginatesWithCursor() throws Exception {
        createNote("one");
        createNote("two");
        createNote("three");

        String first = mvc.perform(get("/v1/notes").param("limit", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.next_cursor", notNullValue()))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String cursor = JsonPath.read(first, "$.next_cursor");

        mvc.perform(get("/v1/notes").param("limit", "2").param("cursor", cursor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.next_cursor", nullValue()));
    }

    @Test
    void listRejectsBadLimit() throws Exception {
        var result = mvc.perform(get("/v1/notes").param("limit", "500"));
        expectProblem(result, 422, "/v1/notes");
        result.andExpect(jsonPath("$.errors[0].field").value("limit"));
    }

    @Test
    void unknownRouteIs404Problem() throws Exception {
        expectProblem(mvc.perform(get("/nope")), 404, "/nope");
    }

    @Test
    void requestIdIsEchoedOrGenerated() throws Exception {
        mvc.perform(get("/healthz").header("X-Request-ID", "abc-123"))
                .andExpect(header().string("X-Request-ID", "abc-123"));
        mvc.perform(get("/healthz")).andExpect(header().string("X-Request-ID", matchesPattern("[0-9a-f-]{36}")));
        mvc.perform(get("/healthz").header("X-Request-ID", "bad id\nwith newline"))
                .andExpect(header().string("X-Request-ID", matchesPattern("[0-9a-f-]{36}")));
    }

    @Test
    void securityHeadersOnEveryResponse() throws Exception {
        for (String path : new String[] {"/healthz", "/v1/notes", "/nope"}) {
            mvc.perform(get(path))
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(header().string("Referrer-Policy", "no-referrer"))
                    .andExpect(header().string("Cache-Control", "no-store"));
        }
    }
}
