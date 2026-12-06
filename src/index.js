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
