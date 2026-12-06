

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
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function detectPlatform(host) {
  host = host.toLowerCase().replace(/^www\./, "");

  for (const [name, domains] of Object.entries(platforms)) {
    if (domains.some(domain =>
      host === domain || host.endsWith("." + domain)
    )) {
      return name;
    }
  }

  return "direct-or-other";
}

function getFileName(pathname) {
  const lastPart = pathname.split("/").pop() || "video";

  try {
    return decodeURIComponent(lastPart);
  } catch {
    return lastPart;
  }
}

function getMediaType(pathname) {
  const extension = pathname.split(".").pop().toLowerCase();

  const types = {
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
    m4v: "video/x-m4v",
    ogg: "video/ogg"
  };

  return types[extension] || "application/octet-stream";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        app: "ClipFetch",
        version: "3.0.0"
      });
    }

    if (url.pathname === "/api/analyze") {
      if (request.method !== "POST") {
        return json({ error: "Method not allowed" }, 405);
      }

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
          throw new Error("Invalid protocol");
        }
      } catch {
        return json({ error: "Invalid URL" }, 400);
      }

      const platform = detectPlatform(parsed.hostname);

      // Social platform recognition
      if (platform !== "direct-or-other") {
        return json({
          ok: true,
          platform,
          downloadable: false,
          metadataAvailable: false,
          title: null,
          thumbnail: null,
          duration: null,
          qualities: [],
          message:
            "Platform detected. Video information and downloads require an official or licensed provider."
        });
      }

      // Direct media file recognition
      const isMedia = /\.(mp4|webm|mov|m4v|ogg)$/i.test(
        parsed.pathname
      );

      if (!isMedia) {
        return json({
          ok: true,
          platform: "unknown",
          downloadable: false,
          metadataAvailable: false,
          title: null,
          thumbnail: null,
          qualities: [],
          message: "Please provide a direct media file URL."
        });
      }

      const fileName = getFileName(parsed.pathname);

      return json({
        ok: true,
        platform: "direct-media",
        downloadable: true,
        metadataAvailable: true,
        title: fileName,
        fileName,
        thumbnail: null,
        duration: null,
        contentType: getMediaType(parsed.pathname),
        qualities: ["Original quality"],
        downloadUrl: parsed.href,
        message: "Direct media file detected."
      });
    }

    return env.ASSETS.fetch(request);
  }
};
