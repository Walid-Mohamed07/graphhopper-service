FROM eclipse-temurin:21-jre-alpine

ARG GRAPHHOPPER_VERSION=11.0

RUN apk add --no-cache wget \
    && mkdir -p /app /data \
    && wget -q -O /app/graphhopper-web.jar \
        "https://repo1.maven.org/maven2/com/graphhopper/graphhopper-web/${GRAPHHOPPER_VERSION}/graphhopper-web-${GRAPHHOPPER_VERSION}.jar"

COPY config.yml entrypoint.sh /app/
RUN chmod +x /app/entrypoint.sh

WORKDIR /app
ENTRYPOINT ["/app/entrypoint.sh"]
