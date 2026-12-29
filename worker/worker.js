const MODES = new Set(["evaluate", "plan", "build", "earn"]);
const MODEL = "gemini-3.8-flash";

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || "*";
    const requestOrigin = request.headers.get("Origin") || "";
    if (allowedOrigin !== "*" && requestOrigin !== allowedOrigin) {
      return json({ error: "Bu kaynaktan isteğe izin verilmiyor." }, 403, allowedOrigin);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Vary": "Origin"
        }
      });
    }
    if (request.method !== "POST") {
      return json({ error: "Yalnızca POST isteği kabul edilir." }, 405, allowedOrigin);
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: "AI bağlantısı henüz etkinleştirilmedi." }, 503, allowedOrigin);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Geçerli bir JSON isteği gönder." }, 400, allowedOrigin); }

    const idea = typeof body.idea === "string" ? body.idea.trim() : "";
    const mode = typeof body.mode === "string" ? body.mode : "evaluate";
    if (idea.length < 12 || idea.length > 4000) {
      return json({ error: "Fikrini en az 12, en fazla 4.000 karakterle anlat." }, 400, allowedOrigin);
    }
    if (!MODES.has(mode)) {
      return json({ error: "Geçersiz analiz türü." }, 400, allowedOrigin);
    }

    const modeNames = {
      evaluate: "fikir değerlendirme",
      plan: "iş planı",
      build: "ürünü hayata geçirme",
      earn: "ilk gelir ve müşteri kazanma"
    };

    const prompt = `Sen IdeaUp adlı girişim ve fikir geliştirme asistanısın. Türkçe yanıt ver. Kullanıcının fikrine özel, uygulanabilir ve gerçekçi bir ${modeNames[mode]} hazırla.
Fikri uydurma bilgilerle övme. Bilinmeyen pazar, maliyet, mevzuat veya rakip verilerini gerçekmiş gibi sunma; doğrulanması gereken varsayımları açıkça belirt. Kullanıcıyı büyük harcama yapmaya yönlendirme. Önce düşük maliyetli doğrulama ve ilk müşteri adımlarına odaklan.
Yalnızca geçerli JSON döndür; markdown kullanma. Şu şemayı kullan:
{
 "title": "kısa başlık",
 "summary": "fikre özel 2-3 cümle",
 "customer": "ilk hedef müşteri grubu",
 "value": "çözdüğü sorun ve değer önerisi",
 "validation": ["test edilecek varsayım 1", "2", "3"],
 "revenue": ["gelir modeli 1", "2", "3"],
 "roadmap": ["somut adım 1", "2", "3", "4", "5"],
 "risks": "önemli riskler ve doğrulanması gerekenler",
 "firstAction": "bugün yapılabilecek tek küçük adım"
}
Kullanıcının seçtiği çalışma türü: ${modeNames[mode]}.
Kullanıcının fikri:
${idea}`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.45,
              responseMimeType: "application/json",
              maxOutputTokens: 1400
            }
          })
        }
      );

      if (!response.ok) {
        // Do not expose provider details or secrets to visitors.
        return json({ error: "AI servisine şu anda ulaşılamıyor. Biraz sonra tekrar dene." }, 502, allowedOrigin);
      }
      const payload = await response.json();
      console.log("GEMINI YANITI:",JSON.stringify(payload));
      const raw = payload.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      let result;
      try { result = JSON.parse(raw); }
      catch { return json({ error: "AI yanıtı okunamadı. Lütfen tekrar dene." }, 502, allowedOrigin); }

      const fields = ["title", "summary", "customer", "value", "risks", "firstAction"];
      if (!fields.every(k => typeof result[k] === "string") ||
          !["validation", "revenue", "roadmap"].every(k => Array.isArray(result[k]))) {
        return json({ error: "AI yanıtı beklenen biçimde değil. Lütfen tekrar dene." }, 502, allowedOrigin);
      }
      return json({ result }, 200, allowedOrigin);
    } catch {
      return json({ error: "Bağlantı kurulamadı. Lütfen tekrar dene." }, 502, allowedOrigin);
    }
  }
};
