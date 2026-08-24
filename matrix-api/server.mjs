import http from "node:http";

const port = 3000;
const graphHopperBaseUrl = (process.env.GRAPHHOPPER_BASE_URL ?? "http://graphhopper:8989").replace(/\/+$/, "");
const concurrency = positiveInteger(process.env.MATRIX_CONCURRENCY, 8);
const maxPoints = positiveInteger(process.env.MATRIX_MAX_POINTS, 50);

function positiveInteger(value, fallback) {
    const parsed = Number.parseInt(value ?? "", 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function sendJson(response, status, payload) {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(payload));
}

async function readJson(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > 1_000_000) throw new Error("Request body is too large.");
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isPoint(value) {
    return (
        Array.isArray(value) &&
        value.length === 2 &&
        Number.isFinite(value[0]) &&
        Number.isFinite(value[1]) &&
        value[0] >= -180 &&
        value[0] <= 180 &&
        value[1] >= -90 &&
        value[1] <= 90
    );
}

async function route(origin, destination, profile) {
    if (origin[0] === destination[0] && origin[1] === destination[1]) {
        return { distance: 0, time: 0 };
    }

    try {
        const response = await fetch(`${graphHopperBaseUrl}/route`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                points: [origin, destination],
                profile,
                calc_points: false,
                instructions: false,
            }),
        });
        if (!response.ok) return { distance: null, time: null };

        const payload = await response.json();
        const path = payload.paths?.[0];
        return {
            distance: typeof path?.distance === "number" ? path.distance : null,
            time: typeof path?.time === "number" ? Math.round(path.time / 1000) : null,
        };
    } catch {
        return { distance: null, time: null };
    }
}

async function mapWithConcurrency(items, worker) {
    const results = new Array(items.length);
    let nextIndex = 0;

    async function runWorker() {
        while (nextIndex < items.length) {
            const index = nextIndex;
            nextIndex += 1;
            results[index] = await worker(items[index]);
        }
    }

    await Promise.all(
        Array.from({ length: Math.min(concurrency, items.length) }, runWorker),
    );
    return results;
}

async function matrix(request, response) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        sendJson(response, 400, { message: error instanceof Error ? error.message : "Invalid JSON." });
        return;
    }

    const points = body.points;
    const profile = typeof body.profile === "string" ? body.profile : "car";
    if (!Array.isArray(points) || points.length < 2 || !points.every(isPoint)) {
        sendJson(response, 400, { message: "points must contain at least two [longitude, latitude] coordinates." });
        return;
    }
    if (points.length > maxPoints) {
        sendJson(response, 400, { message: `A maximum of ${maxPoints} points is allowed.` });
        return;
    }

    const pairs = points.flatMap((origin, originIndex) =>
        points.map((destination, destinationIndex) => ({
            origin,
            destination,
            originIndex,
            destinationIndex,
        })),
    );
    const routes = await mapWithConcurrency(pairs, (pair) =>
        route(pair.origin, pair.destination, profile),
    );
    const distances = points.map(() => Array(points.length).fill(null));
    const times = points.map(() => Array(points.length).fill(null));

    routes.forEach((result, index) => {
        const pair = pairs[index];
        distances[pair.originIndex][pair.destinationIndex] = result.distance;
        times[pair.originIndex][pair.destinationIndex] = result.time;
    });

    sendJson(response, 200, { distances, times });
}

const server = http.createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/health") {
        try {
            const upstream = await fetch(`${graphHopperBaseUrl}/info`);
            sendJson(response, upstream.ok ? 200 : 503, { ok: upstream.ok });
        } catch {
            sendJson(response, 503, { ok: false });
        }
        return;
    }

    if (request.method === "POST" && request.url === "/matrix") {
        await matrix(request, response);
        return;
    }

    sendJson(response, 404, { message: "Not found." });
});

server.listen(port, "0.0.0.0");
