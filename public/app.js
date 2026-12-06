

const $ = (id) => document.getElementById(id);

// Main elements
const urlInput = $("url");
const analyzeBtn = $("analyze");
const pasteBtn = $("paste");
const statusText = $("status");
const details = $("details");
const platformText = $("platform");
const messageText = $("message");
const downloadBtn = $("download");
const qualitySelect = $("quality");
const thumbnail = $("thumbnail");
const thumbnailContainer = $("thumbnail-container");
const installBtn = $("installBtn");

// Translations
const translations = {
  en: {
    heading: "Analyze Your Video Link",
    subtitle: "Paste a video link to check available options.",
    urlLabel: "Video URL",
    paste: "Paste",
    analyze: "Analyze Link →",
    videoDetails: "Video Details",
    qualityLabel: "Video Quality",
    download: "Download Video",
    historyTitle: "Download History",
    historyEmpty: "No download history yet.",
    clearHistory: "Clear History",
    installTitle: "Install ClipFetch",
    installDescription: "Add ClipFetch to your home screen.",
    installButton: "Install App",
    platformsTitle: "Recognized Platforms",
    platformNotice: "Platform recognition does not mean downloading is supported."
  },

  ps: {
    heading: "خپل ویډیو لینک وڅېړئ",
    subtitle: "د ویډیو لینک داخل کړئ.",
    urlLabel: "د ویډیو لینک",
    paste: "نښلول",
    analyze: "لینک وڅېړه ←",
    videoDetails: "د ویډیو معلومات",
    qualityLabel: "د ویډیو کیفیت",
    download: "ویډیو ډاونلوډ",
    historyTitle: "د ډاونلوډ تاریخچه",
    historyEmpty: "تر اوسه تاریخچه نشته.",
    clearHistory: "تاریخچه پاکول",
    installTitle: "ClipFetch نصب کړئ",
    installDescription: "ClipFetch خپل Home Screen ته اضافه کړئ.",
    installButton: "اپلیکیشن نصب کړئ",
    platformsTitle: "پېژندل شوي پلاتفورمونه",
    platformNotice: "د پلاتفورم پېژندل د ډاونلوډ ضمانت نه دی."
  },

  fa: {
    heading: "لینک ویدیو را بررسی کنید",
    subtitle: "لینک ویدیو را وارد کنید.",
    urlLabel: "لینک ویدیو",
    paste: "چسپاندن",
    analyze: "بررسی لینک ←",
    videoDetails: "معلومات ویدیو",
    qualityLabel: "کیفیت ویدیو",
    download: "دانلود ویدیو",
    historyTitle: "تاریخچه دانلود",
    historyEmpty: "هنوز تاریخچه‌ای وجود ندارد.",
    clearHistory: "پاک کردن تاریخچه",
    installTitle: "نصب ClipFetch",
    installDescription: "ClipFetch را به صفحه اصلی اضافه کنید.",
    installButton: "نصب اپلیکیشن",
    platformsTitle: "پلتفرم‌های شناسایی‌شده",
    platformNotice: "شناسایی پلتفرم به معنای پشتیبانی از دانلود نیست."
  }
};

let currentDownloadUrl = null;
let currentFileName = "video";
let installPrompt = null;
let downloadProgressElement = null;
let downloadProgressText = null;

// Language
function setLanguage(language) {
  const selected = translations[language] ? language : "en";

  document.documentElement.lang = selected;
  document.documentElement.dir =
    selected === "ps" || selected === "fa" ? "rtl" : "ltr";

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;

    if (translations[selected][key]) {
      element.textContent = translations[selected][key];
    }
  });

  localStorage.setItem("clipfetch-language", selected);
}

const languageSelect = $("language");

if (languageSelect) {
  languageSelect.addEventListener("change", event => {
    setLanguage(event.target.value);
  });

  const savedLanguage =
    localStorage.getItem("clipfetch-language") || "en";

  setLanguage(savedLanguage);
  languageSelect.value = savedLanguage;
}

// Theme
const themeBtn = $("theme");

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("light");

    localStorage.setItem(
      "clipfetch-theme",
      document.body.classList.contains("light") ? "light" : "dark"
    );
  });
}

if (localStorage.getItem("clipfetch-theme") === "light") {
  document.body.classList.add("light");
}

// Clipboard - Replace old link with new link
if (pasteBtn) {
  pasteBtn.addEventListener("click", async () => {
    try {
      const copiedText = await navigator.clipboard.readText();
      const newUrl = copiedText.trim();

      if (!newUrl) {
        statusText.textContent = "Clipboard is empty.";
        return;
      }

      urlInput.value = newUrl;

      // Reset previous analysis
      currentDownloadUrl = null;
      currentFileName = "video";

      downloadBtn.disabled = true;
      qualitySelect.replaceChildren();
      qualitySelect.disabled = true;

      details.hidden = true;
      thumbnailContainer.hidden = true;
      thumbnail.removeAttribute("src");

      statusText.textContent = "New link pasted successfully.";

    } catch {
      statusText.textContent =
        "Please allow clipboard access or paste manually.";
    }
  });
}

// History
function getHistory() {
  try {
    return JSON.parse(
      localStorage.getItem("clipfetch-history") || "[]"
    );
  } catch {
    return [];
  }
}

function saveHistory(url) {
  const history = getHistory();

  history.unshift({
    url,
    date: new Date().toLocaleString()
  });

  localStorage.setItem(
    "clipfetch-history",
    JSON.stringify(history.slice(0, 30))
  );

  renderHistory();
}

function renderHistory() {
  const list = $("history-list");
  const empty = $("history-empty");

  if (!list || !empty) return;

  const history = getHistory();

  list.replaceChildren();
  empty.hidden = history.length > 0;

  history.forEach(item => {
    const li = document.createElement("li");
    const link = document.createElement("a");

    link.href = item.url;
    link.textContent = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const date = document.createElement("small");
    date.textContent = item.date;

    li.append(link, date);
    list.appendChild(li);
  });
}

const clearHistoryBtn = $("clear-history");

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener("click", () => {
    localStorage.removeItem("clipfetch-history");
    renderHistory();
  });
}

renderHistory();

// Remove old progress display
function clearDownloadProgress() {
  if (downloadProgressElement) {
    downloadProgressElement.remove();
    downloadProgressElement = null;
  }

  if (downloadProgressText) {
    downloadProgressText.remove();
    downloadProgressText = null;
  }
}

// Analyze link
if (analyzeBtn) {
  analyzeBtn.addEventListener("click", async () => {
    let parsedUrl;

    try {
      parsedUrl = new URL(urlInput.value.trim());

      if (!["https:", "http:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      statusText.textContent = "Please enter a valid URL.";
      return;
    }

    analyzeBtn.disabled = true;
    downloadBtn.disabled = true;

    currentDownloadUrl = null;
    currentFileName = "video";

    clearDownloadProgress();

    details.hidden = true;
    thumbnailContainer.hidden = true;
    thumbnail.removeAttribute("src");

    qualitySelect.replaceChildren();
    qualitySelect.disabled = true;

    statusText.textContent = "Analyzing link. Please wait...";

    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url: parsedUrl.href
        }),
        signal: controller.signal
      });

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error("Server returned an invalid response.");
      }

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message ||
          result.error ||
          `Analysis failed (${response.status}).`
        );
      }

      details.hidden = false;

      $("video-title").textContent =
        result.title || "Video information unavailable";

      platformText.textContent =
        "Platform: " + (result.platform || "Unknown");

      messageText.textContent = result.message || "";

      $("duration").textContent = result.duration
        ? "Duration: " + result.duration
        : "";

      $("file-name").textContent = result.fileName
        ? "File: " + result.fileName
        : "";

      $("file-type").textContent = result.contentType
        ? "Type: " + result.contentType
        : "";

      // Thumbnail
      if (result.thumbnail) {
        thumbnail.src = result.thumbnail;
        thumbnailContainer.hidden = false;
      }

      // Quality options
      (result.qualities || []).forEach(quality => {
        const option = document.createElement("option");

        option.value = quality;
        option.textContent = quality;

        qualitySelect.appendChild(option);
      });

      qualitySelect.disabled = !result.qualities?.length;

      // Download availability
      if (result.downloadable && result.downloadUrl) {
        const downloadUrl = new URL(
          result.downloadUrl,
          window.location.origin
        );

        if (
          downloadUrl.protocol === "https:" ||
          downloadUrl.protocol === "http:"
        ) {
          currentDownloadUrl = downloadUrl.href;
          currentFileName = result.fileName || "video";

          downloadBtn.disabled = false;
          downloadBtn.hidden = false;
        }
      }

      if (!currentDownloadUrl) {
        downloadBtn.disabled = true;
        messageText.textContent =
          result.message ||
          "Download is not available for this link.";
      }

      saveHistory(parsedUrl.href);

      statusText.textContent = "Analysis completed.";

    } catch (error) {
      statusText.textContent =
        error.name === "AbortError"
          ? "Request timed out. Please try again."
          : error.message || "Connection failed. Please try again.";

    } finally {
      clearTimeout(timeoutId);
      analyzeBtn.disabled = false;
    }
  });
}

// Download with progress and error handling
if (downloadBtn) {
  downloadBtn.addEventListener("click", async () => {
    if (!currentDownloadUrl) {
      statusText.textContent =
        "Download is not available for this link.";
      return;
    }

    let objectUrl = null;

    try {
      const downloadEndpoint = new URL(
        "/api/download",
        window.location.origin
      );

      downloadEndpoint.searchParams.set("url", currentDownloadUrl);

      downloadBtn.disabled = true;
      downloadBtn.textContent = "Starting download...";

      statusText.textContent = "Connecting to video server...";

      clearDownloadProgress();

      // Progress text
      downloadProgressText = document.createElement("p");
      downloadProgressText.textContent = "Preparing download...";

      // Progress bar
      downloadProgressElement = document.createElement("progress");
      downloadProgressElement.max = 100;
      downloadProgressElement.value = 0;
      downloadProgressElement.style.width = "100%";

      downloadBtn.insertAdjacentElement(
        "afterend",
        downloadProgressText
      );

      downloadProgressText.insertAdjacentElement(
        "afterend",
        downloadProgressElement
      );

      const response = await fetch(downloadEndpoint.href);

      if (!response.ok) {
        let errorMessage = "Download failed.";

        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {}

        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error(
          "Your browser does not support download progress."
        );
      }

      const contentLength = Number(
        response.headers.get("Content-Length") || 0
      );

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

          downloadProgressElement.value = percent;
          downloadProgressText.textContent =
            `Downloading: ${percent}%`;

          downloadBtn.textContent = `${percent}%`;

        } else {
          downloadProgressText.textContent =
            `Downloaded: ${(received / 1048576).toFixed(1)} MB`;

          downloadBtn.textContent = "Downloading...";
        }
      }

      const contentType =
        response.headers.get("Content-Type") ||
        "application/octet-stream";

      const blob = new Blob(chunks, {
        type: contentType
      });

      objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = currentFileName || "video";
      link.style.display = "none";

      document.body.appendChild(link);
      link.click();
      link.remove();

      downloadProgressElement.value = 100;
      downloadProgressText.textContent =
        "Download completed: 100%";

      downloadBtn.textContent = "Download Complete";

      statusText.textContent =
        "Download completed. Check your browser's save options.";

      setTimeout(() => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }

        downloadBtn.textContent =
          translations[localStorage.getItem("clipfetch-language") || "en"].download;

        downloadBtn.disabled = false;

        clearDownloadProgress();
      }, 3000);

    } catch (error) {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }

      statusText.textContent =
        error.message || "Download failed. Please try again.";

      downloadBtn.textContent = "Try Again";
      downloadBtn.disabled = false;

      if (downloadProgressText) {
        downloadProgressText.textContent =
          "Download failed. Please try again.";
      }
    }
  });
}

// PWA Install
function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isInStandaloneMode() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
}

// Android / Chromium install prompt
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});

// Successful installation
window.addEventListener("appinstalled", () => {
  installPrompt = null;

  if (statusText) {
    statusText.textContent =
      "ClipFetch installed successfully!";
  }
});

// Install button
if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (isInStandaloneMode()) {
      alert("ClipFetch is already installed!");
      return;
    }

    if (isIOS()) {
      alert(
        "To install ClipFetch on iPhone:\n\n" +
        "1. Open this website in Safari.\n" +
        "2. Tap the Share button.\n" +
        "3. Select Add to Home Screen.\n" +
        "4. Tap Add."
      );
      return;
    }

    if (installPrompt) {
      try {
        await installPrompt.prompt();

        const choice = await installPrompt.userChoice;

        if (choice.outcome === "accepted") {
          statusText.textContent = "Installation accepted.";
        } else {
          statusText.textContent = "Installation cancelled.";
        }

        installPrompt = null;

      } catch {
        alert(
          "Open your browser menu and select Install App or Add to Home Screen."
        );
      }

      return;
    }

    alert(
      "Open your browser menu and select Install App or Add to Home Screen."
    );
  });
}
