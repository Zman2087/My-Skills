package com.example.{{APP_SNAKE}}.http;

import java.net.URI;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Fills in the problem fields Spring leaves empty, whichever handler produced the problem: {@code
 * type} (Spring omits the default {@code about:blank}), {@code title} and {@code instance} (the
 * request path).
 */
@RestControllerAdvice
class ProblemDetailsNormalizer implements ResponseBodyAdvice<Object> {

    private static final URI ABOUT_BLANK = URI.create("about:blank");

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(
            Object body,
            MethodParameter returnType,
            MediaType contentType,
            Class<? extends HttpMessageConverter<?>> converterType,
            ServerHttpRequest request,
            ServerHttpResponse response) {
        if (body instanceof ProblemDetail problem) {
            if (problem.getType() == null) {
                problem.setType(ABOUT_BLANK);
            }
            HttpStatus status = HttpStatus.resolve(problem.getStatus());
            if (problem.getTitle() == null && status != null) {
                problem.setTitle(status.getReasonPhrase());
            }
            if (problem.getInstance() == null) {
                problem.setInstance(URI.create(request.getURI().getRawPath()));
            }
        }
        return body;
    }
}
