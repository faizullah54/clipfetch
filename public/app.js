

    // Download direct public video files as attachments
    if (url.pathname === "/api/download") {
      const mediaUrl = url.searchParams.get("url");

      let media;
      try {
        media = new URL(mediaUrl);
      } catch {
        return json({ error: "Invalid video URL." }, 400);
      }

      if (
        media.protocol !== "https:" ||
        media.username ||
        media.password ||
        !/\.(mp4|webm|mov|m4v|ogg)$/i.test(media.pathname) ||
        ["localhost", "127.0.0.1", "::1"].includes(media.hostname)
      ) {
        return json({ error: "Unsupported video URL." }, 400);
      }

      let videoResponse;
      try {
        videoResponse = await fetch(media.href, {
          redirect: "manual"
        });
      } catch {
        return json({ error: "Could not fetch video file." }, 502);
      }

      if (!videoResponse.ok || videoResponse.status >= 300) {
        return json({ error: "Video file is unavailable." }, 502);
      }

      const filename = decodeURIComponent(
        media.pathname.split("/").pop() || "video.mp4"
      ).replace(/["\\\r\n]/g, "_");

      return new Response(videoResponse.body, {
        headers: {
          "Content-Type":
            videoResponse.headers.get("Content-Type") || "application/octet-stream",
          "Content-Disposition":
            `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
        }
      });
    }
