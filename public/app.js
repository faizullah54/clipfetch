

const urlInput = document.getElementById("url");
const analyzeBtn = document.getElementById("analyze");
const pasteBtn = document.getElementById("paste");
const statusText = document.getElementById("status");
const details = document.getElementById("details");
const platformText = document.getElementById("platform");
const messageText = document.getElementById("message");
const downloadBtn = document.getElementById("download");
const themeBtn = document.getElementById("theme");

// Leave empty when the API is served by the same Cloudflare Worker.
// If the Worker has a separate domain, put its base URL here.
const API_BASE = "";

let currentDownloadUrl = null;

// Paste link
pasteBtn.addEventListener("click", async () => {
  try {
    const clipboardText = await navigator.clipboard.readText();

    if (!clipboardText.trim()) {
      statusText.textContent = "Clipboard is empty.";
      return;
    }

    urlInput.value = clipboardText.trim();
    statusText.textContent = "Link pasted successfully.";
  } catch {
    statusText.textContent =
      "Clipboard access unavailable. Please paste the link manually.";
  }
});

// Analyze link
analyzeBtn.addEventListener("click", async () => {
  const inputValue = urlInput.value.trim();

  if (!inputValue) {
    statusText.textContent = "Please enter a video URL.";
    return;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(inputValue);

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    statusText.textContent = "Please enter a valid HTTP or HTTPS URL.";
    return;
  }

  analyzeBtn.disabled = true;
  downloadBtn.disabled = true;
  downloadBtn.onclick = null;
  currentDownloadUrl = null;
  details.hidden = true;

  statusText.textContent = "Analyzing link...";

  try {
    const response = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url: parsedUrl.href
      })
    });

    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Analysis failed.");
    }

    details.hidden = false;

    platformText.textContent =
      "Platform: " + (result.platform || "Unknown");

    messageText.textContent =
      result.message || "Analysis completed.";

    if (
      result.downloadable === true &&
      result.platform === "direct-media"
    ) {
      currentDownloadUrl = parsedUrl.href;
      downloadBtn.disabled = false;

      downloadBtn.onclick = () => {
        if (!currentDownloadUrl) return;

        const link = document.createElement("a");
        link.href = currentDownloadUrl;
        link.download = "";
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
      };
    }

    statusText.textContent = "Link analysis completed.";

  } catch (error) {
    details.hidden = true;
    statusText.textContent =
      error.message || "Unable to connect to the server.";
  } finally {
    analyzeBtn.disabled = false;
  }
});

// Theme switch
themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("light");
});
