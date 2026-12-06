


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
      qualities: [],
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
    duration: formatDuration(video.contentDetails?.duration || ""),
    qualities: [],
    message: "Video information loaded. Downloading requires an authorized provider."
  });

} catch (error) {
  return json({
    ok: false,
    platform,
    downloadable: false,
    qualities: [],
    message: error.name === "AbortError"
      ? "YouTube API timed out. Please try again."
      : "Could not connect to YouTube API."
  }, 502);

} finally {
  clearTimeout(timeoutId);
}

