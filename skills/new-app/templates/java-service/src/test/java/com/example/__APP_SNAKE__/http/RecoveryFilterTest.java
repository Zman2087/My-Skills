package com.example.{{APP_SNAKE}}.http;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.ServletException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RecoveryFilterTest {

    @Test
    void exceptionFromChainBecomes500ProblemWithoutDetails() throws Exception {
        var request = new MockHttpServletRequest("GET", "/boom");
        var response = new MockHttpServletResponse();

        new RecoveryFilter().doFilter(request, response, (req, res) -> {
            throw new ServletException("secret internal detail");
        });

        assertThat(response.getStatus()).isEqualTo(500);
        assertThat(response.getContentType()).startsWith("application/problem+json");
        assertThat(response.getContentAsString())
                .contains("\"instance\":\"/boom\"")
                .doesNotContain("secret internal detail");
    }
}
