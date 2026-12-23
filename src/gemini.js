// Gemini image generation.
const URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent";
// Rough cost when Gemini refuses.
const REFUSAL_COST = 0.005;

// One picture from the given prompt parts.
export async function generate(env, parts, imageConfig) {
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseModalities: ["IMAGE"], ...(imageConfig && { imageConfig }) },
  });

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await fetch(URL, {
        method: "POST",
        headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (e) {
      lastError = e;
      continue;
    }
    if (res.status >= 500 || res.status === 429) {
      lastError = new Error(`Gemini HTTP ${res.status}`);
      continue;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);

    const blockReason = data.promptFeedback?.blockReason;
    const candidate = data.candidates?.[0];
    const image = candidate?.content?.parts?.find((p) => p.inlineData && !p.thought)?.inlineData;
    if (image) {
      return { ok: true, b64: image.data, type: image.mimeType || "image/png", cost: Number(env.GEMINI_COST_PER_IMAGE) };
    }
    return { ok: false, reason: blockReason || candidate?.finishReason || "NO_IMAGE", cost: REFUSAL_COST };
  }
  throw lastError;
}
