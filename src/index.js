
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range"
};

const VIDEO_EXTENSIONS =
  /\.(mp4|m4v|webm|mov|avi|mkv|ogg|ogv|3gp|mpeg|mpg|ts|mts|m2ts|wmv|flv)$/i;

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

function isPublicHttpUrl(url) {
  if (!["http:", "https:"].includes(url.protocol)) return false;
  if (url.username || url.password) return false;

  const host = url.hostname.toLowerCase();

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]"
  ) return false;

  // Block common private and link-local IPv4 ranges.
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);

  if (ipv4) {
    const [a, b] = ipv4.slice(1).map(Number);

    if (
      ipv4.slice(1).some(n => n > 255) ||
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) return false;
  }

  return true;
}

function getFileName(url) {
  let name = url.pathname.split("/").pop() || "video";
  try {
    name = decodeURIComponent(name);
  } catch {}

  name = name.replace(/[^\w.\-() ]/g, "_").slice(0, 120);

  if (!VIDEO_EXTENSIONS.test(name)) {
    name = "video" + (name.includes(".") ? "" : ".mp4");
  }

  return name;
}

async function downloadDirectFile(request) {
  const requestUrl = new URL(request.url);
  const rawUrl = requestUrl.searchParams.get("url");

  if (!rawUrl) {
    return json({ ok: false, message: "Missing download URL." }, 400);
  }

  let target;

  try {
    target = new URL(rawUrl);
  } catch {
    return json({ ok: false, message: "Invalid download URL." }, 400);
  }

  if (!isPublicHttpUrl(target) || !VIDEO_EXTENSIONS.test(target.pathname)) {
    return json({
      ok: false,
      message: "Only public direct video-file URLs are supported."
    }, 400);
  }

  try {
    let upstream;
    let current = target;

    // Follow a small number of redirects, validating each destination.
    for (let i = 0; i <= 3; i++) {
      if (!isPublicHttpUrl(current)) {
        return json({ ok: false, message: "Unsafe redirect destination." }, 400);
      }

      const headers = new Headers({
        "User-Agent": "ClipFetch/1.0"
      });

      const range = request.headers.get("Range");
      if (range) headers.set("Range", range);

      upstream = await fetch(current.href, {
        method: "GET",
        headers,
        redirect: "manual"
      });

      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const location = upstream.headers.get("Location");

        if (!location || i === 3) {
          return json({ ok: false, message: "Too many or invalid redirects." }, 502);
        }

        current = new URL(location, current);
        if (!VIDEO_EXTENSIONS.test(current.pathname)) {
          return json({ ok: false, message: "Redirect is not a direct video file." }, 400);
        }
        continue;
      }

      break;
    }

    if (!upstream || !upstream.ok && upstream.status !== 206) {
      return json({
        ok: false,
        message: "The video host did not allow this download."
      }, 502);
    }

    const contentType = (upstream.headers.get("Content-Type") || "").toLowerCase();

    if (
      contentType &&
      !contentType.startsWith("video/") &&
      !contentType.includes("octet-stream") &&
      !contentType.includes("application/mp4")
    ) {
      return json({
        ok: false,
        message: "The URL did not return a video file."
      }, 415);
    }

    const length = Number(upstream.headers.get("Content-Length") || 0);

    if (length > 200 * 1024 * 1024) {
      return json({
        ok: false,
        message: "This file is larger than the 200 MB download limit."
      }, 413);
    }

    const filename = getFileName(current);
    const headers = new Headers(CORS_HEADERS);

    headers.set("Content-Type", contentType || "application/octet-stream");
    headers.set(
      "Content-Disposition",
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`
    );
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");

    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers
    });

  } catch {
    return json({
      ok: false,
      message: "Download failed. The video host may block this request."
    }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        app: "ClipFetch",
        version: "4.0.0"
      });
    }

    if (url.pathname === "/api/download") {
      if (request.method !== "GET") {
        return json({ ok: false, message: "Method not allowed." }, 405);
      }
      return downloadDirectFile(request);
    }

    if (url.pathname === "/api/analyze") {
      if (request.method !== "POST") {
        return json({ ok: false, message: "Method not allowed." }, 405);
      }

      let body;

      try {
        body = await request.json();
      } catch {
        return json({ ok: false, message: "Invalid JSON request." }, 400);
      }

      let inputUrl;

      try {
        inputUrl = new URL(body.url);
      } catch {
        return json({ ok: false, message: "Please enter a valid URL." }, 400);
      }

      if (!isPublicHttpUrl(inputUrl)) {
        return json({
          ok: false,
          message: "Only public HTTP and HTTPS links are supported."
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
        const timeoutId = setTimeout(() => controller.abort(), 8000);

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
            duration: formatDuration(video.contentDetails?.duration || ""),
            qualities: [],
            message: "Video information loaded. Use YouTube's authorized viewing and download options."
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

      const directMedia = VIDEO_EXTENSIONS.test(inputUrl.pathname);

      if (directMedia) {
        return json({
          ok: true,
          platform: "direct",
          downloadable: true,
          downloadUrl: inputUrl.href,
          qualities: ["Original"],
          fileName: getFileName(inputUrl),
          message: "Direct video file detected. Ready to download."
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
        message: "This link is not a supported direct video file."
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
