
const $ = (id) => document.getElementById(id);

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
let installPrompt = null;

function setLanguage(language) {
  const selected = translations[language] ? language : "en";

  document.documentElement.lang = selected;
  document.documentElement.dir = selected === "ps" || selected === "fa"
    ? "rtl"
    : "ltr";

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;
    if (translations[selected][key]) {
      element.textContent = translations[selected][key];
    }
  });

  localStorage.setItem("clipfetch-language", selected);
}

$("language").addEventListener("change", event => {
  setLanguage(event.target.value);
});

setLanguage(localStorage.getItem("clipfetch-language") || "en");
$("language").value = localStorage.getItem("clipfetch-language") || "en";

// Theme
$("theme").addEventListener("click", () => {
  document.body.classList.toggle("light");

  localStorage.setItem(
    "clipfetch-theme",
    document.body.classList.contains("light") ? "light" : "dark"
  );
});

if (localStorage.getItem("clipfetch-theme") === "light") {
  document.body.classList.add("light");
}

// Clipboard
pasteBtn.addEventListener("click", async () => {
  try {
    urlInput.value = await navigator.clipboard.readText();
    statusText.textContent = "Link pasted successfully.";
  } catch {
    statusText.textContent = "Please paste the link manually.";
  }
});

// History
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem("clipfetch-history") || "[]");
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
  const history = getHistory();

  list.replaceChildren();
  $("history-empty").hidden = history.length > 0;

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

$("clear-history").addEventListener("click", () => {
  localStorage.removeItem("clipfetch-history");
  renderHistory();
});

renderHistory();

// Analyze
analyzeBtn.addEventListener("click", async () => {
  let parsedUrl;

  try {
    parsedUrl = new URL(urlInput.value.trim());

    if (!["https:", "http:"].includes(parsedUrl.protocol)) {
      throw new Error();
    }
  } catch {
    statusText.textContent = "Please enter a valid URL.";
    return;
  }

  analyzeBtn.disabled = true;
  downloadBtn.disabled = true;
  downloadBtn.onclick = null;
  currentDownloadUrl = null;
  details.hidden = true;
  thumbnailContainer.hidden = true;

  statusText.textContent = "Analyzing link...";

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url: parsedUrl.href })
    });

    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Analysis failed.");
    }

    details.hidden = false;

    $("video-title").textContent = result.title || "Video information unavailable";
    platformText.textContent = "Platform: " + result.platform;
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

    if (result.thumbnail) {
      thumbnail.src = result.thumbnail;
      thumbnailContainer.hidden = false;
    }

    qualitySelect.replaceChildren();

    (result.qualities || []).forEach(quality => {
      const option = document.createElement("option");
      option.value = quality;
      option.textContent = quality;
      qualitySelect.appendChild(option);
    });

    qualitySelect.disabled = !result.qualities?.length;

    if (result.downloadable && result.downloadUrl) {
      currentDownloadUrl = result.downloadUrl;
      downloadBtn.disabled = false;
    }

    saveHistory(parsedUrl.href);
    statusText.textContent = "Analysis completed.";

  } catch (error) {
    statusText.textContent = error.message || "Connection failed.";
  } finally {
    analyzeBtn.disabled = false;
  }
});

// Download
downloadBtn.addEventListener("click", () => {
  if (!currentDownloadUrl) return;

  const link = document.createElement("a");
  link.href = currentDownloadUrl;
  link.download = "";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
});

// PWA install prompt (supported browsers)
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});

$("install-app").addEventListener("click", async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    return;
  }

  alert(
    "iPhone: Open Safari Share menu, then choose Add to Home Screen. Android: Open browser menu and choose Install App."
  );
});


