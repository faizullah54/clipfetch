
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json"
    }
  });
}

function detectPlatform(url) {
  const host = url.hostname.toLowerCase();

  if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
  if (host.includes("facebook.com") || host.includes("fb.watch")) return "facebook";
  if (host.includes("tiktok.com")) return "tiktok";
  if (host.includes("twitter.com") || host.includes("x.com")) return "x";

  return "unknown";
}

function getYouTubeId(url) {
  if (url.hostname.includes("youtu.be")) {
    return url.pathname.split("/").filter(Boolean)[0] || null;
  }

  if (url.pathname === "/watch") {
    return url.searchParams.get("v");
  }

  const match = url.pathname.match(/^\/(shorts|embed)\/([^/?]+)/);
  return match ? match[2] : null;
}

function formatDuration(duration) {
  if (!duration) return "";

  const match = duration.match(
    /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
  );

  if (!match) return "";

  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);

  return [
    ...(hours ? [hours] : []),
    String(minutes).padStart(hours ? 2 : 1, "0"),
    String(seconds).padStart(2, "0")
  ].join(":");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: CORS_HEADERS
      });
    }

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        app: "ClipFetch",
        version: "3.4.0"
      });
    }

    if (url.pathname === "/api/analyze") {
      if (request.method !== "POST") {
        return json({
          ok: false,
          message: "Method not allowed"
        }, 405);
      }

      let body;

      try {
        body = await request.json();
      } catch {
        return json({
          ok: false,
          message: "Invalid JSON request"
        }, 400);
      }

      let inputUrl;

      try {
        inputUrl = new URL(body.url);
      } catch {
        return json({
          ok: false,
          message: "Please enter a valid URL."
        }, 400);
      }

      if (!["http:", "https:"].includes(inputUrl.protocol)) {
        return json({
          ok: false,
          message: "Only HTTP and HTTPS links are supported."
        }, 400);
      }

      const platform = detectPlatform(inputUrl);

      if (platform === "youtube") {
        const videoId = getYouTubeId(inputUrl);

        if (!videoId) {
          return json({
            ok: false,
            platform,
            message: "Invalid YouTube video URL."
          }, 400);
        }

        if (!env.YOUTUBE_API_KEY) {
          return json({
            ok: false,
            platform,
            message: "YouTube API key is not configured."
          }, 500);
        }

        const apiUrl = new URL(
          "https://www.googleapis.com/youtube/v3/videos"
        );

        apiUrl.searchParams.set("part", "snippet,contentDetails");
        apiUrl.searchParams.set("id", videoId);
        apiUrl.searchParams.set("key", env.YOUTUBE_API_KEY);

        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(),
          8000
        );

        try {
          const apiResponse = await fetch(apiUrl, {
            signal: controller.signal
          });

          const apiData = await apiResponse.json();

          if (!apiResponse.ok) {
            return json({
              ok: false,
              platform,
              downloadable: false,
              apiStatus: apiResponse.status,
              apiError: apiData.error?.errors?.[0]?.reason || "unknown",
              message: apiData.error?.message || "YouTube API request failed."
            }, 502);
          }

          const video = apiData.items?.[0];

          if (!video) {
            return json({
              ok: false,
              platform,
              downloadable: false,
              message: "Video not found or information unavailable."
            });
          }

          return json({
            ok: true,
            platform,
            downloadable: false,
            metadataAvailable: true,
            title: video.snippet?.title || "YouTube video",
            thumbnail:
              video.snippet?.thumbnails?.high?.url ||
              video.snippet?.thumbnails?.medium?.url ||
              video.snippet?.thumbnails?.default?.url ||
              null,
            duration: formatDuration(
              video.contentDetails?.duration || ""
            ),
            qualities: [],
            message: "Video information loaded. Use an authorized provider for downloading."
          });

        } catch (error) {
          return json({
            ok: false,
            platform,
            downloadable: false,
            message: error.name === "AbortError"
              ? "YouTube API timed out. Please try again."
              : "Could not connect to YouTube API."
          }, 502);

        } finally {
          clearTimeout(timeoutId);
        }
      }

      // Supported direct video formats
      const directMedia = /\.(mp4|m4v|webm|mov|avi|mkv|ogg|ogv|3gp|mpeg|mpg|ts|mts|m2ts|wmv|flv)$/i.test(
        inputUrl.pathname
      );

      if (directMedia) {
        return json({
          ok: true,
          platform: "direct",
          downloadable: true,
          downloadUrl: inputUrl.href,
          qualities: ["Original"],
          message: "Direct media file detected."
        });
      }

      if (platform !== "unknown") {
        return json({
          ok: true,
          platform,
          downloadable: false,
          qualities: [],
          message: "Use the platform's authorized player or download options."
        });
      }

      return json({
        ok: false,
        platform: "unknown",
        downloadable: false,
        message: "This link type is not supported."
      }, 400);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("ClipFetch API is running.", {
      headers: CORS_HEADERS
    });
  }
};
