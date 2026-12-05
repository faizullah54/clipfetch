
const urlInput = document.getElementById("url");
const analyzeBtn = document.getElementById("analyze");
const pasteBtn = document.getElementById("paste");
const statusText = document.getElementById("status");
const details = document.getElementById("details");
const platformText = document.getElementById("platform");
const messageText = document.getElementById("message");
const downloadBtn = document.getElementById("download");

pasteBtn.addEventListener("click", async () => {
  try {
    urlInput.value = await navigator.clipboard.readText();
    statusText.textContent = "Link pasted successfully.";
  } catch {
    statusText.textContent = "Please paste your link manually.";
  }
});

analyzeBtn.addEventListener("click", async () => {
  const url = urlInput.value.trim();

  if (!url) {
    statusText.textContent = "Please enter a video URL.";
    return;
  }

  analyzeBtn.disabled = true;
  downloadBtn.disabled = true;
  details.hidden = true;
  statusText.textContent = "Analyzing link...";

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Analysis failed");
    }

    details.hidden = false;
    platformText.textContent =
      "Platform: " + result.platform;

    messageText.textContent =
      result.message || "Analysis complete.";

    if (result.downloadable && result.platform === "direct-media") {
      downloadBtn.disabled = false;
      downloadBtn.onclick = () => {
        const link = document.createElement("a");
        link.href = url;
        link.download = "";
        document.body.appendChild(link);
        link.click();
        link.remove();
      };
    }

    statusText.textContent = "Link analysis completed.";

  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    analyzeBtn.disabled = false;
  }
});

document.getElementById("theme").addEventListener("click", () => {
  document.body.classList.toggle("light");
});
