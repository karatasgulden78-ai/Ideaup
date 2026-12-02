import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "30kb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

const languageNames = {
  tr: "Turkish",
  en: "English"
};

app.post("/api/idea", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "Gemini API anahtarı sunucuda ayarlı değil. GEMINI_API_KEY ortam değişkenini ekleyin."
      });
    }

    const { idea, mode = "evaluate", language = "tr", history = [] } = req.body || {};
    if (typeof idea !== "string" || idea.trim().length < 12) {
      return res.status(400).json({ error: "Lütfen fikrini en az birkaç cümleyle anlat." });
    }
    if (idea.length > 6000) return res.status(400).json({ error: "Fikir metni çok uzun. 6.000 karakteri aşmasın." });

    const lang = languageNames[language] || languageNames.tr;
    const modeNames = {
      evaluate: "evaluate the idea critically",
      plan: "create a practical business plan",
      build: "create a product implementation plan",
      earn: "create a first-revenue and customer acquisition plan"
    };
    const task = modeNames[mode] || modeNames.evaluate;

    const safeHistory = Array.isArray(history)
      ? history.slice(-8).map(m => `${m.role === "assistant" ? "IdeaUp" : "User"}: ${String(m.text || "").slice(0, 2500)}`).join("\n")
      : "";

    const prompt = `
You are IdeaUp, a practical and candid startup/product-building coach.
Respond entirely in ${lang}.
The user's selected goal is: ${task}.
The user's idea is:
"""${idea.trim()}"""

${safeHistory ? `Recent conversation:\n${safeHistory}` : ""}

Your job is to help turn THIS specific idea into an actionable project, not to give generic repeated advice.
Rules:
- Refer to concrete details from the user's idea in every section.
- If essential information is missing, state assumptions clearly and ask up to 3 focused questions at the end.
- Never invent competitor names, market statistics, legal requirements, prices, costs, or evidence.
- If live research is unavailable, label competitor and market points as research tasks, not verified facts.
- Give realistic low-budget first steps and separate must-have features from later features.
- Include monetization only where it fits this idea; explain the best first test.
- Be honest about risks and reasons the idea might fail.
- Avoid vague advice such as "identify your audience" unless you specify exactly which audience for this idea.
- Use clear headings and concise bullet points.
- Finish with one specific action the user can do today.

Structure:
1. Idea in one sentence
2. Problem and proposed solution
3. First target customer (specific)
4. MVP: 3-5 essential features / service steps
5. How to build it (low-budget route, tools or skills needed; don't claim you have built it)
6. Revenue model and first payment test
7. Competitor/market validation: what must be researched and how
8. First 7 practical steps
9. Main risks and assumptions
10. Up to 3 questions that would materially improve the plan
11. One action to do today
`;

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({ model: MODEL, input: prompt })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data?.error?.message || `Gemini API returned ${response.status}`;
      return res.status(502).json({ error: `Gemini bağlantı hatası: ${detail}` });
    }

    let output = data.output_text || "";
    if (!output && Array.isArray(data.steps)) {
      output = data.steps
        .filter(s => s.type === "model_output")
        .flatMap(s => s.content || [])
        .filter(c => c.type === "text")
        .map(c => c.text || "")
        .join("\n");
    }
    if (!output) return res.status(502).json({ error: "Gemini yanıt verdi ancak metin bulunamadı. Lütfen tekrar deneyin." });

    res.json({ answer: output, model: MODEL });
  } catch (err) {
    console.error("IdeaUp API error:", err);
    res.status(500).json({ error: "Beklenmeyen sunucu hatası. Biraz sonra tekrar deneyin." });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

app.listen(PORT, () => console.log(`IdeaUp running on port ${PORT}`));
