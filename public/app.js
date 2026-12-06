
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 12000);

let response;

try {
  response = await fetch("/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ url: parsedUrl.href }),
    signal: controller.signal
  });
} finally {
  clearTimeout(timeout);
}
