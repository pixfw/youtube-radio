const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "access-control-max-age": "86400"
        }
      });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "youtube-radio-api",
        database: Boolean(env.DB)
      });
    }

    if (url.pathname === "/api/channels" && request.method === "GET") {
      if (!env.DB) {
        return json({ error: "D1 binding DB is not configured" }, 503);
      }

      try {
        const result = await env.DB.prepare(
          `SELECT id, youtube_channel_id, title, description, thumbnail_url,
                  category, created_at
           FROM channels
           WHERE is_active = 1
           ORDER BY title COLLATE NOCASE`
        ).all();

        return json({ channels: result.results ?? [] });
      } catch (error) {
        return json({ error: "Database query failed" }, 500);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Not found" }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return json({ error: "Static assets binding is not configured" }, 503);
  }
};
