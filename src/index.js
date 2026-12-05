
const platforms = {
  youtube: ["youtube.com", "youtu.be"],
  facebook: ["facebook.com", "fb.watch"],
  tiktok: ["tiktok.com"],
  x: ["x.com", "twitter.com"]
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

function detectPlatform(host) {
  host = host.toLowerCase().replace(/^www\./, "");

  for (const [name, domains] of Object.entries(platforms)) {
    if (domains.some(d => host === d || host.endsWith("." + d))) {
      return name;
    }
  }

  return "direct-or-other";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({ ok: true, app: "ClipFetch", version: "2.0.0" });
    }

    if (url.pathname === "/api/analyze" && request.method === "POST") {
      let body;

      try {
        body = await request.json();
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }

      let parsed;

      try {
        parsed = new URL(body.url);

        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error();
        }
      } catch {
        return json({ error: "Invalid URL" }, 400);
      }

      const platform = detectPlatform(parsed.hostname);

      if (platform !== "direct-or-other") {
        return json({
          ok: true,
          platform,
          downloadable: false,
          message: "Platform detected. An official or licensed provider is required for permitted downloads.",
          qualities: []
        });
      }

      const direct = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i.test(
        parsed.pathname + parsed.search
      );

      if (!direct) {
        return json({
          ok: true,
          platform: "unknown",
          downloadable: false,
          message: "Please use a direct media URL."
        });
      }

      return json({
        ok: true,
        platform: "direct-media",
        downloadable: true,
        message: "Direct media link detected.",
        qualities: ["Original quality"]
      });
    }

    return env.ASSETS.fetch(request);
  }
};
