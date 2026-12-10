package com.example.{{APP_SNAKE}}.config;

import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.ThrowableProxyUtil;
import java.time.Instant;
import java.util.Locale;
import org.springframework.boot.json.JsonWriter;
import org.springframework.boot.logging.structured.StructuredLogFormatter;

/**
 * One JSON object per line with the contract's field names: {@code ts}, {@code level}, {@code msg},
 * plus {@code logger}, every MDC entry (e.g. {@code request_id}), every SLF4J key/value pair (e.g.
 * {@code status}, {@code duration_ms}) and {@code stack_trace} for errors.
 */
public class JsonLogFormatter implements StructuredLogFormatter<ILoggingEvent> {

    private final JsonWriter<ILoggingEvent> writer = JsonWriter.<ILoggingEvent>of(members -> {
                members.add(
                        "ts",
                        event -> Instant.ofEpochMilli(event.getTimeStamp()).toString());
                members.add("level", event -> event.getLevel().toString().toLowerCase(Locale.ROOT));
                members.add("msg", ILoggingEvent::getFormattedMessage);
                members.add("logger", ILoggingEvent::getLoggerName);
                members.from(ILoggingEvent::getMDCPropertyMap)
                        .whenNotEmpty()
                        .usingPairs((mdc, pairs) -> mdc.forEach(pairs::accept));
                members.from(ILoggingEvent::getKeyValuePairs)
                        .whenNotEmpty()
                        .usingPairs((kvs, pairs) -> kvs.forEach(kv -> pairs.accept(kv.key, kv.value)));
                members.add("stack_trace", ILoggingEvent::getThrowableProxy)
                        .whenNotNull()
                        .as(ThrowableProxyUtil::asString);
            })
            .withNewLineAtEnd();

    @Override
    public String format(ILoggingEvent event) {
        return writer.writeToString(event);
    }
}
