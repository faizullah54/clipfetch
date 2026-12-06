

 // Download with progress and error handling
if (downloadBtn) {
  downloadBtn.addEventListener("click", async () => {
    if (!currentDownloadUrl) {
      statusText.textContent = "Download is not available.";
      return;
    }

    let progressBar;
    let progressText;

    try {
      const downloadEndpoint = new URL(
        "/api/download",
        window.location.origin
      );

      downloadEndpoint.searchParams.set("url", currentDownloadUrl);

      downloadBtn.disabled = true;
      downloadBtn.textContent = "Starting download...";

      statusText.textContent = "Connecting to video server...";

      // Create progress display
      progressText = document.createElement("p");
      progressText.textContent = "Preparing download...";

      progressBar = document.createElement("progress");
      progressBar.max = 100;
      progressBar.value = 0;
      progressBar.style.width = "100%";

      downloadBtn.insertAdjacentElement("afterend", progressText);
      progressText.insertAdjacentElement("afterend", progressBar);

      const response = await fetch(downloadEndpoint.href);

      if (!response.ok) {
        let errorMessage = "Download failed.";

        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {}

        throw new Error(errorMessage);
      }

      const contentLength = Number(
        response.headers.get("Content-Length") || 0
      );

      if (!response.body) {
        throw new Error("Your browser does not support download progress.");
      }

      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        chunks.push(value);
        received += value.length;

        if (contentLength > 0) {
          const percent = Math.min(
            100,
            Math.round((received / contentLength) * 100)
          );

          progressBar.value = percent;
          progressText.textContent =
            `Downloading: ${percent}%`;

          downloadBtn.textContent = `${percent}%`;
        } else {
          progressText.textContent =
            `Downloaded: ${(received / 1048576).toFixed(1)} MB`;
          downloadBtn.textContent = "Downloading...";
        }
      }

      const contentType =
        response.headers.get("Content-Type") ||
        "application/octet-stream";

      const blob = new Blob(chunks, { type: contentType });
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = currentFileName || "video";

      document.body.appendChild(link);
      link.click();
      link.remove();

      progressBar.value = 100;
      progressText.textContent = "Download completed: 100%";
      downloadBtn.textContent = "Download Complete";

      statusText.textContent =
        "Download completed. Save the file to your device.";

      setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        downloadBtn.textContent = "Download Video";
        downloadBtn.disabled = false;
      }, 3000);

    } catch (error) {
      statusText.textContent =
        error.message || "Download failed. Please try again.";

      downloadBtn.textContent = "Try Again";
      downloadBtn.disabled = false;

      if (progressText) {
        progressText.textContent = "Download failed.";
      }

    }
  });
}
