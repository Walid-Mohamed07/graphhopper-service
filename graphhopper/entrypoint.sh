#!/bin/sh
set -eu

if [ ! -s /data/data.pbf ]; then
    rm -f /data/data.pbf.part
    wget -O /data/data.pbf.part "$OSM_PBF_URL"
    mv /data/data.pbf.part /data/data.pbf
fi

exec java $JAVA_OPTS \
    -jar /app/graphhopper-web.jar server /app/config.yml
