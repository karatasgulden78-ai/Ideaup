const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" }
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === "GET") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "Bu istek yöntemi desteklenmiyor." }, 405);
    }

    if (!env.GEMINI_API_KEY) {
      return json({ error: "GEMINI_API_KEY adlı Cloudflare gizli değişkeni eksik." }, 500);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "İstek gövdesi geçerli JSON değil." }, 400);
    }

    const idea = typeof body.idea === "string" ? body.idea.trim() : "";
    const mode = ["evaluate", "plan", "build", "earn"].includes(body.mode) ? body.mode : "evaluate";

    if (idea.length < 12) {
      return json({ error: "Lütfen fikrinizi en az 12 karakterle açıklayın." }, 400);
    }

    const modeInstructions = {
      evaluate: "Fikri değerlendir: fırsatlar, hedef müşteri, farklılaşma, doğrulanması gereken varsayımlar ve riskler.",
      plan: "Uygulanabilir bir iş planı hazırla: müşteri, değer önerisi, gelir modeli, başlangıç maliyetleri için tahmini aralıklar ve pazara çıkış.",
      build: "Ürünü hayata geçirme planı hazırla: MVP kapsamı, temel özellikler, teknoloji/araç seçenekleri, geliştirme sırası ve testler.",
      earn: "İlk geliri elde etmeye odaklan: satılabilir teklif, ilk müşteri profili, müşteri bulma kanalları, fiyatlandırma denemesi ve 7 günlük eylem planı."
    };

    const prompt = `Sen IDE-UP adlı girişim ve ürün geliştirme asistanısın. Kullanıcının fikrini uygulanabilir, gerçekçi ve somut adımlara dönüştür. Türkçe yanıt ver. Abartılı vaatlerde bulunma; bilinmeyen maliyetleri kesinmiş gibi sunma, tahmin olduğunu belirt. Genel tavsiyeler yerine bu fikre özel öneriler ver.
Görev: ${modeInstructions[mode]}
Kullanıcının fikri: ${idea}

Yalnızca şu alanlardan oluşan geçerli JSON döndür:
{
  "title": "Kısa başlık",
  "summary": "2-3 cümlelik özet",
  "customer": "İlk hedef müşteri ve neden",
  "value": "Çözdüğü sorun ve değer önerisi",
  "validation": ["Doğrulama adımı 1", "Doğrulama adımı 2", "Doğrulama adımı 3"],
  "revenue": ["Gelir modeli 1", "Gelir modeli 2", "Gelir modeli 3"],
  "roadmap": ["Somut adım 1", "Somut adım 2", "Somut adım 3", "Somut adım 4", "Somut adım 5"],
  "risks": "En önemli riskler ve bunları azaltma yolu",
  "firstAction": "Bugün yapılabilecek tek ve net ilk iş"
}
Her alanı doldur. Listelerde tam olarak belirtilen sayıda madde ver.`;

    try {
      const apiResponse = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.6,
              maxOutputTokens: 2500
            }
          })
        }
      );

      const apiData = await apiResponse.json().catch(() => null);

      if (!apiResponse.ok) {
        const message = apiData?.error?.message || "Gemini API isteği başarısız oldu.";
        return json({ error: message }, apiResponse.status >= 400 && apiResponse.status < 600 ? apiResponse.status : 502);
      }

      const text = apiData?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
      if (!text) {
        return json({ error: "Gemini boş yanıt verdi. Lütfen yeniden deneyin." }, 502);
      }

      let result;
      try {
        result = JSON.parse(text);
      } catch {
        const cleaned = text.replace(/^\`\`\`json\s*/i, "").replace(/^\`\`\`/, "").replace(/\`\`\`$/, "").trim();
        result = JSON.parse(cleaned);
      }

      const required = ["title", "summary", "customer", "value", "validation", "revenue", "roadmap", "risks", "firstAction"];
      for (const key of required) {
        if (result[key] === undefined || result[key] === null) {
          return json({ error: "Yapay zekâ yanıtı eksik alan içeriyor. Lütfen yeniden deneyin." }, 502);
        }
      }

      return json({ result });
    } catch (error) {
      return json({ error: "Sunucu hatası: " + (error?.message || "Bilinmeyen hata") }, 500);
    }
  }
};