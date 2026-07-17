// netlify/functions/generate.js
// Holds the Anthropic API key server-side. The browser calls this endpoint,
// this function adds the secret key and forwards the request to Claude.
// Set ANTHROPIC_API_KEY in Netlify: Site settings > Environment variables.

exports.handler = async function (event) {
  // Basic CORS so the tool works whether it's on the Netlify domain or embedded.
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Server is missing ANTHROPIC_API_KEY. Add it in Netlify environment variables." }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid request body." }) };
  }

  const about = (payload.about || "").toString().slice(0, 600).trim();
  const tone = (payload.tone || "playful").toString().slice(0, 40);
  const emoji = (payload.emoji || "some").toString().slice(0, 20);

  if (!about) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Please describe yourself or your brand first." }) };
  }

  // Emoji guidance mapped to the three settings.
  const emojiRule = {
    none: "Use absolutely no emojis in any bio.",
    some: "Use 1 to 2 tasteful emojis per bio, placed naturally.",
    lots: "Use 3 to 5 emojis per bio, woven through the text where they fit."
  }[emoji] || "Use 1 to 2 tasteful emojis per bio.";

  // Tone guidance for richer, more distinct results.
  const toneRule = {
    playful:      "playful, fun, and lighthearted with personality and wit",
    aesthetic:    "soft, aesthetic, and dreamy, with a calm curated feeling",
    bold:         "bold, confident, and punchy, making a strong statement",
    professional: "polished and professional, credible without being stiff",
    warm:         "warm, friendly, and welcoming, like talking to a friend"
  }[tone] || "playful and fun";

  const system = [
    "You are an expert Instagram bio writer who understands the creator economy, personal branding, and how great bios convert profile visitors into followers.",
    "You write bios that are punchy, specific, and scroll-stopping. You avoid generic filler and cliches.",
    "Every bio MUST be 150 characters or fewer, including spaces and emojis. This is a hard Instagram limit. Count carefully.",
    "Instagram bios support line breaks. You may use up to 3 short lines when it improves readability, or keep it to a single line.",
    "You separate ideas with clean dividers like the vertical bar, bullet, or line breaks, not with long sentences.",
    "Return ONLY valid JSON, no preamble, no markdown, no code fences. The shape is exactly: {\"bios\": [\"bio one\", \"bio two\", \"bio three\"]}"
  ].join(" ");

  const user = [
    "Write 3 distinct Instagram bio options for this person or brand.",
    "",
    "About them: " + about,
    "Tone: " + toneRule + ".",
    "Emojis: " + emojiRule,
    "",
    "Make the 3 options meaningfully different from each other in structure and angle, not small rewordings.",
    "Keep every option at or under 150 characters.",
    "Return only the JSON object."
  ].join("\n");

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system: system,
        messages: [{ role: "user", content: user }]
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Upstream error from the model.", detail: errText.slice(0, 500) }) };
    }

    const data = await resp.json();
    const text = (data.content || [])
      .filter(function (b) { return b.type === "text"; })
      .map(function (b) { return b.text; })
      .join("")
      .trim();

    // Strip any accidental code fences, then parse.
    const clean = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();

    let bios = [];
    try {
      const parsed = JSON.parse(clean);
      bios = Array.isArray(parsed.bios) ? parsed.bios : [];
    } catch (e) {
      // Fallback: split lines if the model didn't return clean JSON.
      bios = clean.split("\n").map(function (l) { return l.replace(/^["\-\d.\s]+/, "").replace(/"$/, "").trim(); }).filter(Boolean).slice(0, 3);
    }

    bios = bios.map(function (b) { return (b || "").toString().trim(); }).filter(Boolean).slice(0, 3);

    if (!bios.length) {
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Could not generate bios. Please try again." }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ bios: bios }) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Request failed.", detail: (e && e.message) ? e.message : String(e) }) };
  }
};
