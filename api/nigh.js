/**
 * NIGH — Función de IA, 100% GRATIS (Google Gemini)
 * Va en api/nigh.js, junto a index.html.
 * Variable de entorno necesaria en Vercel: GEMINI_API_KEY
 */

export const config = {
  maxDuration: 30,
};

// Si un modelo deja de existir (404) o se queda sin cupo (429),
// se prueba automáticamente el siguiente.
const MODELOS = [
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Falta configurar GEMINI_API_KEY en Vercel" });
  }

  const { system, message } = req.body || {};
  const userMessage = typeof message === "string" ? message.slice(0, 4000) : "";
  const systemPrompt = typeof system === "string" ? system.slice(0, 3000) : undefined;

  if (!userMessage) {
    return res.status(400).json({ error: "Falta el campo message" });
  }

  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: userMessage }] }],
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
  });

  let ultimoError = null;

  for (const modelo of MODELOS) {
    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body }
      );
      const data = await geminiRes.json();

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return res.status(200).json({ text, modelo });
      }

      // Sin texto: guardamos el error y probamos el siguiente modelo
      ultimoError = data?.error?.code || geminiRes.status;
      console.error(`Modelo ${modelo} falló:`, JSON.stringify(data?.error || data));
    } catch (err) {
      ultimoError = String(err);
      console.error(`Error con ${modelo}:`, err);
    }
  }

  return res.status(200).json({ text: "", errorCode: ultimoError });
}
