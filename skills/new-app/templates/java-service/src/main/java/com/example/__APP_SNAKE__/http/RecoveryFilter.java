package com.example.{{APP_SNAKE}}.http;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 3rd: last line of defence for exceptions that escape Spring MVC (e.g. thrown by a later filter).
 * Logs the stack trace and returns a generic 500 problem.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
class RecoveryFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RecoveryFilter.class);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException {
        try {
            chain.doFilter(request, response);
        } catch (IOException | ServletException | RuntimeException e) {
            log.error("unhandled exception", e);
            if (!response.isCommitted()) {
                response.reset();
                Problems.write(request, response, HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.");
            }
        }
    }
}
