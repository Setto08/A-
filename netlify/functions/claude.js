// Netlify serverless function — proxies requests to Anthropic API.
// The API key lives ONLY here (server-side), never in the browser.
export async function handler(event) {
  // Only allow POST
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: { message: "Method not allowed" } }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: { message: "API anahtarı ayarlanmamış (ANTHROPIC_API_KEY)" } }) };
  }

  let body;
  try { body = JSON.parse(event.body); } catch {
    return { statusCode: 400, body: JSON.stringify({ error: { message: "Geçersiz istek" } }) };
  }

  // Safety: cap max_tokens
  if (!body.max_tokens || body.max_tokens > 4000) body.max_tokens = Math.min(body.max_tokens || 1000, 4000);
  if (!body.model) body.model = "claude-sonnet-4-20250514";

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return {
      statusCode: res.status,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ error: { message: "Anthropic'e bağlanılamadı: " + e.message } }) };
  }
}
