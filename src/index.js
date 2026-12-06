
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
    if (domains.some(d => host === d || host.endsWith("." + d))) {
      return name;
    }
  }

  return "direct-or-other";
}

function getYouTubeId(url) {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  if (host === "youtu.be") {
    return url.pathname.split("/").filter(Boolean)[0] || null;
  }

  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    if (url.pathname === "/watch") return url.searchParams.get("v");

    const parts = url.pathname.split("/").filter(Boolean);

    if (["shorts", "embed", "live"].includes(parts[0])) {
      return parts[1] || null;
    }
  }

  return null;
}

function formatDuration(iso) {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";

  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);

  if (h) {
    return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  return `${min}:${String(sec).padStart(2, "0")}`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        app: "ClipFetch",
        version: "3.2.0"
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
          throw new Error();
        }
      } catch {
        return json({ error: "Please enter a valid URL." }, 400);
      }

      const platform = detectPlatform(parsed.hostname);

      if (platform === "youtube") {
        const videoId = getYouTubeId(parsed);

        if (!videoId) {
          return json({
            ok: false,
            platform,
            downloadable: false,
            qualities: [],
            message: "Could not identify the YouTube video."
          });
        }

        if (!env.YOUTUBE_API_KEY) {
          return json({
            ok: false,
            platform,
            downloadable: false,
            qualities: [],
            message: "YouTube API key is not configured."
          });
        }

        const apiUrl = new URL(
          "https://www.googleapis.com/youtube/v3/videos"
        );

        apiUrl.searchParams.set("part", "snippet,contentDetails");
        apiUrl.searchParams.set("id", videoId);
        apiUrl.searchParams.set("key", env.YOUTUBE_API_KEY);

        try {
          const apiResponse = await fetch(apiUrl);
          const apiData = await apiResponse.json();

          if (!apiResponse.ok) {
            return json({
              ok: false,
              platform,
              downloadable: false,
              qualities: [],
              apiStatus: apiResponse.status,
              apiError:
                apiData.error?.errors?.[0]?.reason || "unknown",
              message:
                apiData.error?.message || "YouTube API request failed."
            }, 502);
          }

          const video = apiData.items?.[0];

          if (!video) {
            return json({
              ok: false,
              platform,
              downloadable: false,
              qualities: [],
              message: "Video not found or information unavailable."
            });
          }

          return json({
            ok: true,
            platform,
            downloadable: false,
            metadataAvailable: true,
            title: video.snippet.title,
            thumbnail:
              video.snippet.thumbnails?.high?.url ||
              video.snippet.thumbnails?.medium?.url ||
              video.snippet.thumbnails?.default?.url ||
              null,
            duration: formatDuration(
              video.contentDetails?.duration || ""
            ),
            qualities: [],
            message:
              "Video information loaded. Downloading requires an authorized provider."
          });
        } catch {
          return json({
            ok: false,
            platform,
            downloadable: false,
            qualities: [],
            message: "Could not connect to YouTube API. Please try again."
          }, 502);
        }
      }

      if (platform !== "direct-or-other") {
        return json({
          ok: true,
          platform,
          downloadable: false,
          metadataAvailable: false,
          qualities: [],
          message:
            "Platform detected. Use official sharing or download options where available."
        });
      }

      const isMedia = /\.(mp4|webm|mov|m4v|ogg)$/i.test(
        parsed.pathname
      );

      if (!isMedia) {
        return json({
          ok: true,
          platform: "unknown",
          downloadable: false,
          qualities: [],
          message: "Please provide a direct video file URL."
        });
      }

      const fileName = decodeURIComponent(
        parsed.pathname.split("/").pop() || "video"
      );

      return json({
        ok: true,
        platform: "direct-media",
        downloadable: true,
        metadataAvailable: true,
        title: fileName,
        fileName,
        contentType: "video/*",
        qualities: ["Original quality"],
        downloadUrl: parsed.href,
        message: "Direct video file detected."
      });
    }

    return env.ASSETS.fetch(request);
  }
};
