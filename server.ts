import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Schema, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // Gemini Setup
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  // API Routes
  app.post("/api/generate", async (req, res) => {
    try {
      const { provider, params } = req.body;

      const isChoiceType = params.questionType === 'Pilihan Ganda' || 
                           params.questionType === 'Pilihan Ganda Kompleks' ||
                           params.questionType === 'Tabel Pilihan Ganda' ||
                           params.questionType === 'Tabel Pilihan Ganda Kompleks' ||
                           String(params.questionType || '').toLowerCase().includes('pilihan ganda');

      if (provider === 'gemini') {
        const geminiApiKey = String(req.body.apiKey || process.env.GEMINI_API_KEY || "").trim();
        if (!geminiApiKey) {
          return res.status(400).json({ error: "API Key Google Gemini belum diatur. Masukkan API Key Gemini di Pengaturan > Tab AI." });
        }
        const requestGenAI = geminiApiKey === process.env.GEMINI_API_KEY
          ? genAI
          : new GoogleGenAI({ apiKey: geminiApiKey });

        const prompt = `
          Anda adalah guru dan pembuat soal ujian profesional berpengalaman. Buatlah ${params.questionCount} butir soal ujian berkualitas tinggi dalam Bahasa Indonesia.
          
          Topik / Materi: ${params.topic}
          Jenjang / Kelas: ${params.gradeLevel}
          Tingkat Kesulitan: ${params.difficulty}
          Tipe Soal: ${params.questionType}
          
          ATURAN STRUKTUR SANGAT KETAT:
          1. Field "text": HANYA berisi stimulus / wacana dan kalimat pertanyaan pokok.
             DILARANG KERAS menuliskan opsi pilihan (A, B, C, D) maupun jawaban di dalam field "text"!
          2. Field "options": ${isChoiceType ? 'Array berisi 4 atau 5 string opsi jawaban bersih (contoh: ["Pilihan Satu", "Pilihan Dua", "Pilihan Tiga", "Pilihan Empat"]). JANGAN sertakan awalan seperti "A.", "B.", dll di dalam teks opsi.' : 'Array kosong [] jika bukan tipe pilihan ganda.'}
          3. Field "correctAnswer": Teks jawaban yang benar ${isChoiceType ? '(harus sama persis dengan salah satu string opsi di dalam array options)' : ''}.
          4. Field "explanation": Pembahasan ringkas mengapa jawaban tersebut benar.
          
          OUTPUT FORMAT:
          HANYA keluarkan JSON Array valid sesuai schema. Jangan ada teks atau markdown di luar JSON.
        `;

        let responseSchema: Schema;
        if (isChoiceType) {
            responseSchema = {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        text: { type: Type.STRING, description: "Hanya teks stimulus dan pertanyaan. Tidak boleh ada opsi A/B/C/D." },
                        options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Daftar teks opsi jawaban bersih tanpa awalan huruf A/B/C/D." },
                        correctAnswer: { type: Type.STRING, description: "Teks jawaban yang benar sesuai salah satu opsi." },
                        explanation: { type: Type.STRING, description: "Penjelasan pembahasan singkat." }
                    },
                    required: ["text", "options", "correctAnswer"]
                }
            };
        } else {
            responseSchema = {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        text: { type: Type.STRING },
                        correctAnswer: { type: Type.STRING },
                        explanation: { type: Type.STRING }
                    },
                    required: ["text", "correctAnswer"]
                }
            };
        }

        const result = await requestGenAI.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: {
            responseMimeType: "application/json",
            responseSchema: responseSchema,
          },
        });

        const text = result.text;
        if (!text) throw new Error("Empty response from Gemini");
        res.json(JSON.parse(text));
      } else if (provider === 'pollinations') {
        const prompt = `
            Anda adalah guru profesional dan pembuat soal ujian kurikulum. Buatlah tepat ${params.questionCount} butir soal ujian dalam Bahasa Indonesia.
            Topik: ${params.topic}
            Jenjang: ${params.gradeLevel}
            Tingkat Kesulitan: ${params.difficulty}
            Tipe Soal: ${params.questionType}
            
            ATURAN FORMAT JSON WAJIB:
            1. Field "text": HANYA berisi wacana/stimulus dan kalimat pertanyaan soal.
               PERINGATAN KERAS: DILARANG menyatukan opsi pilihan jawaban (seperti A, B, C, D) ke dalam field "text"!
            2. Field "options": ${isChoiceType ? 'Array berisi 4 atau 5 opsi jawaban terpisah tanpa awalan A/B/C/D. Contoh: ["Kerbau dan rumput", "Capung dan neneng", "Kumbang penyerbuk dan bunga", "Manusia dan buku"]' : 'Array kosong [] jika bukan pilihan ganda.'}
            3. Field "correctAnswer": ${isChoiceType ? 'Teks jawaban yang benar persis sama dengan salah satu opsi di atas (contoh: "Kumbang penyerbuk dan bunga")' : 'Kunci jawaban yang diharapkan'}
            4. Field "explanation": Pembahasan ringkas mengapa jawaban tersebut benar.
            
            PENTING: Output HANYA JSON Array valid tanpa teks pembuka/penutup.
            Contoh struktur:
            [
              {
                "text": "Simbiosis mutualisme terjadi ketika kedua organisme saling berfaedah. Berikut ini merupakan contoh hubungan simbiosis mutualisme:",
                "options": ["Kerbau dan rumput", "Capung dan neneng", "Kumbang penyerbuk dan bunga", "Manusia dan buku"],
                "correctAnswer": "Kumbang penyerbuk dan bunga",
                "explanation": "Kumbang mendapatkan nektar dan bunga terbantu dalam penyerbukan."
              }
            ]
        `;

        const response = await fetch('https://text.pollinations.ai/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: [
                    { role: 'system', content: 'You are a helpful assistant that outputs strictly JSON arrays of exam questions. Never include options in the question text field.' },
                    { role: 'user', content: prompt }
                ],
                model: 'openai',
                seed: Math.floor(Math.random() * 1000)
            })
        });

        if (!response.ok) throw new Error("Gagal menghubungi layanan Pollinations AI.");
        const text = await response.text();
        
        // Use a simple JSON extractor if needed, but Pollinations is usually clean with this prompt
        try {
            res.json(JSON.parse(text));
        } catch (e) {
             // Fallback: try to extract JSON if it's wrapped in markdown
             const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/```([\s\S]*?)```/);
             if (jsonMatch && jsonMatch[1]) {
                res.json(JSON.parse(jsonMatch[1]));
             } else {
                throw e;
             }
        }
      } else if (provider === 'openrouter') {
        const openRouterKey = req.body.apiKey || process.env.OPENROUTER_API_KEY;
        if (!openRouterKey) {
          return res.status(400).json({ 
            error: "API Key OpenRouter belum diatur. Masukkan API Key OpenRouter Anda (sk-or-v1-...) di menu Pengaturan atau pada modal pembuatan soal." 
          });
        }

        const model = req.body.model || 'google/gemini-2.0-flash-exp:free';

        const prompt = `
Anda adalah pembuat soal ujian profesional dan guru kurikulum berpengalaman.
Buatlah tepat ${params.questionCount} butir soal ujian berkualitas tinggi dalam Bahasa Indonesia.

Informasi Soal:
- Topik / Materi: ${params.topic}
- Jenjang / Kelas: ${params.gradeLevel}
- Tingkat Kesulitan: ${params.difficulty}
- Tipe Soal: ${params.questionType}

ATURAN FORMAT WAJIB (STRICT JSON ONLY):
1. Output WAJIB berupa JSON Array murni.
2. JANGAN sertakan teks pembuka, penutup, atau markdown tambahan di luar blok JSON.
3. Field "text": HANYA berisi stimulus/wacana dan kalimat tanya. DILARANG KERAS menyertakan opsi A, B, C, D di dalam field "text"!
4. Field "options": ${isChoiceType ? 'Array berisi 4 atau 5 opsi unik tanpa awalan huruf A/B/C/D. Nilai "correctAnswer" HARUS sama persis dengan salah satu opsi tersebut.' : 'Array kosong [] jika bukan pilihan ganda.'}
5. Untuk tipe "Esai" atau "Isian Singkat": sediakan kunci jawaban ideal di "correctAnswer".
6. Untuk tipe "Benar-Salah": "correctAnswer" bernilai "Benar" atau "Salah".

Format JSON yang diharapkan:
[
  {
    "text": "Teks pertanyaan soal lengkap tanpa opsi...",
    "options": ["Opsi Satu", "Opsi Dua", "Opsi Tiga", "Opsi Empat"],
    "correctAnswer": "Opsi Satu",
    "explanation": "Penjelasan ringkas pembahasan soal"
  }
]
`;

        const orResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${openRouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://soalgenius.web.app",
            "X-Title": "SoalGenius Exam Builder"
          },
          body: JSON.stringify({
            model: model,
            messages: [
              {
                role: "system",
                content: "Anda adalah AI pembuat soal ujian yang SELALU memberikan output hanya berupa format JSON Array valid sesuai permintaan tanpa penjelasan awal/akhir."
              },
              {
                role: "user",
                content: prompt
              }
            ],
            temperature: 0.6
          })
        });

        if (!orResponse.ok) {
          const errText = await orResponse.text();
          let errMsg = `OpenRouter Error (${orResponse.status})`;
          try {
            const errObj = JSON.parse(errText);
            if (errObj.error?.message) errMsg = errObj.error.message;
          } catch {}
          return res.status(orResponse.status).json({ error: errMsg });
        }

        const orData = await orResponse.json();
        const rawContent = orData.choices?.[0]?.message?.content || "";
        if (!rawContent) {
          throw new Error("Respon kosong diterima dari OpenRouter.");
        }

        // Robust parsing of JSON from model output
        try {
          res.json(JSON.parse(rawContent));
        } catch {
          const jsonMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
          if (jsonMatch && jsonMatch[1]) {
            res.json(JSON.parse(jsonMatch[1]));
          } else {
            const arrayMatch = rawContent.match(/\[\s*\{[\s\S]*\}\s*\]/);
            if (arrayMatch) {
              res.json(JSON.parse(arrayMatch[0]));
            } else {
              throw new Error("Gagal mengurai respon model OpenRouter menjadi JSON.");
            }
          }
        }
      } else {
        res.status(400).json({ error: "Invalid provider" });
      }
    } catch (error: any) {
      console.error("API Error:", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // OpenRouter Models Proxy Endpoint
  app.get("/api/openrouter/models", async (req, res) => {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/models", {
        headers: {
          "HTTP-Referer": "https://soalgenius.web.app",
          "X-Title": "SoalGenius"
        }
      });

      if (!response.ok) {
        throw new Error(`OpenRouter HTTP ${response.status}`);
      }

      const data = await response.json();
      const rawList = Array.isArray(data.data) ? data.data : [];

      const models = rawList.map((m: any) => {
        const promptPrice = m.pricing?.prompt !== undefined ? String(m.pricing.prompt) : "0";
        const completionPrice = m.pricing?.completion !== undefined ? String(m.pricing.completion) : "0";
        const isFree = (m.id && m.id.endsWith(":free")) || 
          (parseFloat(promptPrice) === 0 && parseFloat(completionPrice) === 0);

        return {
          id: m.id,
          name: m.name || m.id,
          description: m.description || "",
          context_length: m.context_length || 0,
          isFree: Boolean(isFree),
          promptPrice,
          completionPrice
        };
      });

      res.json({ models });
    } catch (error: any) {
      console.error("Failed to proxy OpenRouter models:", error);
      // Return curated fallback list so UI remains functional
      res.json({
        models: [
          { id: "google/gemini-2.0-flash-exp:free", name: "Google: Gemini 2.0 Flash Experimental (free)", isFree: true, context_length: 1048576, description: "Model mutakhir Google dengan kecepatan tinggi dan penalaran akurat." },
          { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Meta: Llama 3.3 70B Instruct (free)", isFree: true, context_length: 131072, description: "Model open-source terpopuler dari Meta dengan kapabilitas komprehensif." },
          { id: "deepseek/deepseek-r1:free", name: "DeepSeek: R1 (free)", isFree: true, context_length: 65536, description: "Model reasoning mendalam untuk soal analitis dan HOTS." },
          { id: "qwen/qwen-2.5-72b-instruct:free", name: "Qwen: Qwen 2.5 72B Instruct (free)", isFree: true, context_length: 32768, description: "Model multilingual bertenaga tinggi dari Alibaba Cloud." },
          { id: "mistralai/mistral-7b-instruct:free", name: "Mistral: Mistral 7B Instruct (free)", isFree: true, context_length: 32768, description: "Model efisien dan cepat dari Mistral AI." },
          { id: "openai/gpt-4o-mini", name: "OpenAI: GPT-4o Mini", isFree: false, context_length: 128000, description: "Model cerdas dan hemat dari OpenAI.", promptPrice: "0.00000015", completionPrice: "0.0000006" },
          { id: "anthropic/claude-3.5-haiku", name: "Anthropic: Claude 3.5 Haiku", isFree: false, context_length: 200000, description: "Model cepat dari Anthropic dengan penalaran halus.", promptPrice: "0.0000008", completionPrice: "0.000004" }
        ]
      });
    }
  });

  // WebDAV CORS Proxy Endpoint (helps browser/PWA sync with Nextcloud/OwnCloud/NAS lacking CORS headers)
  app.post("/api/sync/webdav", async (req, res) => {
    try {
      const { url, method, headers, body } = req.body || {};
      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "URL WebDAV wajib diisi." });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
      } catch {
        return res.status(400).json({ error: "Format URL WebDAV tidak valid." });
      }

      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return res.status(400).json({ error: "Hanya protokol HTTP atau HTTPS yang didukung." });
      }

      const hostname = parsedUrl.hostname.toLowerCase().replace(/^\[|\]$/g, "");
      if (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.startsWith("127.") ||
        hostname === "::1" ||
        hostname === "0.0.0.0" ||
        hostname.startsWith("169.254.") ||
        hostname.startsWith("fe80:") ||
        hostname === "metadata.google.internal" ||
        hostname.endsWith(".internal") ||
        hostname.endsWith(".local")
      ) {
        return res.status(403).json({ error: "Host target tidak diizinkan oleh kebijakan keamanan proxy." });
      }

      const allowedMethods = ["GET", "PUT", "HEAD", "PROPFIND", "MKCOL", "OPTIONS"];
      const safeMethod = String(method || "GET").toUpperCase();
      if (!allowedMethods.includes(safeMethod)) {
        return res.status(400).json({ error: `Metode WebDAV ${safeMethod} tidak didukung.` });
      }

      const forwardHeaders: Record<string, string> = {};
      if (headers && typeof headers === "object") {
        const allowList = ["authorization", "depth", "content-type", "if-match", "if-none-match"];
        for (const [key, val] of Object.entries(headers)) {
          if (allowList.includes(key.toLowerCase()) && typeof val === "string") {
            forwardHeaders[key] = val;
          }
        }
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const upstream = await fetch(parsedUrl.toString(), {
        method: safeMethod,
        headers: forwardHeaders,
        body: safeMethod === "PUT" || safeMethod === "PROPFIND" ? (typeof body === "string" ? body : undefined) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const maxBodyBytes = 50 * 1024 * 1024;
      const contentLength = Number(upstream.headers.get("content-length") || "0");
      if (contentLength > maxBodyBytes) {
        return res.status(413).json({ error: "Ukuran file WebDAV melebihi batas maksimum 50 MB." });
      }

      const responseText = safeMethod === "HEAD" ? "" : await upstream.text().catch(() => "");
      if (Buffer.byteLength(responseText, "utf8") > maxBodyBytes) {
        return res.status(413).json({ error: "Ukuran respons WebDAV melebihi batas maksimum 50 MB." });
      }

      return res.json({
        proxiedStatus: upstream.status,
        statusText: upstream.statusText,
        lastModified: upstream.headers.get("last-modified"),
        etag: upstream.headers.get("etag"),
        body: responseText,
      });
    } catch (error: any) {
      const message = error?.name === "AbortError"
        ? "Koneksi ke server WebDAV timeout (melebihi 30 detik)."
        : error?.message || "Gagal menghubungi server WebDAV melalui proxy.";
      return res.status(502).json({ error: message });
    }
  });

  // Telemetry & Feedback Proxy Endpoint (Express parity with Cloudflare Pages functions/api/register.js)
  const NATIVE_TELEMETRY_ORIGINS = new Set([
    "https://localhost",
    "http://localhost",
    "capacitor://localhost",
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
    "app://-",
    "file://",
    "null",
  ]);

  const isAllowedTelemetryOrigin = (req: express.Request): { allowed: boolean; headerOrigin: string | null } => {
    const requestOrigin = req.get("origin");
    if (!requestOrigin) {
      return { allowed: true, headerOrigin: null };
    }
    const hostHeader = req.get("x-forwarded-host") || req.get("host") || "";
    const protoHeader = (req.get("x-forwarded-proto") || req.protocol || "http").split(",")[0].trim();
    const expectedSameOrigin = hostHeader ? `${protoHeader}://${hostHeader}` : "";
    const extraAllowed = new Set(
      String(process.env.TELEMETRY_ALLOWED_ORIGIN || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const allowed =
      (Boolean(expectedSameOrigin) && requestOrigin === expectedSameOrigin) ||
      NATIVE_TELEMETRY_ORIGINS.has(requestOrigin) ||
      extraAllowed.has(requestOrigin);

    return { allowed, headerOrigin: allowed ? requestOrigin : null };
  };

  const applyTelemetryCorsHeaders = (res: express.Response, originHeader: string | null) => {
    res.setHeader("Cache-Control", "no-store");
    if (originHeader) {
      res.setHeader("Access-Control-Allow-Origin", originHeader);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Requested-With");
    }
  };

  const parseSafeUpstreamUrl = (rawUrl: string): string | null => {
    if (!rawUrl) return null;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host.startsWith("127.") ||
        host === "::1" ||
        host === "0.0.0.0" ||
        host.startsWith("169.254.") ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
        host.startsWith("fe80:") ||
        host.endsWith(".internal") ||
        host.endsWith(".local")
      ) {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  };

  app.options("/api/register", (req, res) => {
    const policy = isAllowedTelemetryOrigin(req);
    if (!policy.allowed) {
      return res.status(403).json({ status: "error", message: "origin_not_allowed" });
    }
    applyTelemetryCorsHeaders(res, policy.headerOrigin);
    return res.status(204).end();
  });

  app.get("/api/register", async (req, res) => {
    const policy = isAllowedTelemetryOrigin(req);
    if (!policy.allowed) {
      return res.status(403).json({ status: "error", message: "origin_not_allowed" });
    }
    applyTelemetryCorsHeaders(res, policy.headerOrigin);

    const isDeep = String(req.query.deep || "") === "1";
    const workerUrl = parseSafeUpstreamUrl(String(process.env.TELEMETRY_WORKER_URL || "").trim());
    const workerSecret = String(process.env.TELEMETRY_WORKER_SECRET || "").trim();
    const gasUrl = parseSafeUpstreamUrl(String(process.env.GAS_WEBHOOK_URL || "").trim());

    const via = workerUrl ? "worker" : gasUrl ? "gas" : "none";
    const baseInfo = {
      ok: via !== "none",
      configured: via !== "none",
      via,
      hasPagesWorkerSecret: Boolean(workerSecret),
    };

    if (!isDeep || !workerUrl) {
      return res.json(baseInfo);
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const upstream = await fetch(workerUrl, {
        method: "GET",
        headers: workerSecret ? { "X-Worker-Secret": workerSecret } : {},
        signal: controller.signal,
      });
      clearTimeout(timer);
      const workerJson: any = await upstream.json().catch(() => ({}));
      return res.json({
        ...baseInfo,
        ok: Boolean(baseInfo.ok && upstream.ok && workerJson?.workerConfigured !== false),
        workerStatus: upstream.status,
        workerConfigured: Boolean(workerJson?.workerConfigured),
        workerRequireSecret: Boolean(workerJson?.workerRequireSecret),
        workerHasSecret: Boolean(workerJson?.workerHasSecret),
        workerHasGasSecret: Boolean(workerJson?.workerHasGasSecret),
      });
    } catch {
      return res.json({
        ...baseInfo,
        ok: false,
        workerStatus: 502,
      });
    }
  });

  app.post("/api/register", async (req, res) => {
    const policy = isAllowedTelemetryOrigin(req);
    if (!policy.allowed) {
      return res.status(403).json({ status: "error", message: "origin_not_allowed" });
    }
    applyTelemetryCorsHeaders(res, policy.headerOrigin);

    const data = req.body;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return res.status(400).json({ status: "error", message: "invalid_payload" });
    }

    if (Buffer.byteLength(JSON.stringify(data), "utf8") > 16 * 1024) {
      return res.status(413).json({ status: "error", message: "payload_too_large" });
    }

    const action = String(data.action || "").toLowerCase().trim();
    if (action !== "ping" && action !== "feedback") {
      return res.status(400).json({ status: "error", message: "invalid_action" });
    }

    const clean = (val: unknown, maxLen: number) => String(val == null ? "" : val).trim().slice(0, maxLen);
    const sanitized: Record<string, string> = {
      action,
      device_id: clean(data.device_id, 100),
      device_type: clean(data.device_type, 160),
      app_version: clean(data.app_version, 32),
      local_date: clean(data.local_date, 20),
      institution_name: clean(data.institution_name, 180),
      institution_address: clean(data.institution_address, 240),
      institution_contact: clean(data.institution_contact, 200),
    };

    if (action === "feedback") {
      const cat = clean(data.category, 32);
      sanitized.category = ["Bugs", "Saran", "Pesan"].includes(cat) ? cat : "Pesan";
      sanitized.message = clean(data.message, 1800);
      sanitized.contact = clean(data.contact, 200);
      if (!sanitized.message) {
        return res.status(400).json({ status: "error", message: "empty_message" });
      }
    }

    const workerUrl = parseSafeUpstreamUrl(String(process.env.TELEMETRY_WORKER_URL || "").trim());
    const workerSecret = String(process.env.TELEMETRY_WORKER_SECRET || "").trim();
    const gasUrl = parseSafeUpstreamUrl(String(process.env.GAS_WEBHOOK_URL || "").trim());
    const gasSecret = String(process.env.GAS_SHARED_SECRET || "").trim();

    if (!workerUrl && !gasUrl) {
      return res.status(503).json({ status: "error", message: "telemetry_not_configured" });
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      let upstream: Response;

      if (workerUrl) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (workerSecret) headers["X-Worker-Secret"] = workerSecret;
        upstream = await fetch(workerUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(sanitized),
          signal: controller.signal,
        });
      } else {
        upstream = await fetch(gasUrl!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...sanitized, secret: gasSecret }),
          redirect: "follow",
          signal: controller.signal,
        });
      }

      clearTimeout(timer);
      const text = await upstream.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        const isHtml = /<!doctype|<html/i.test(text);
        return res.status(502).json({
          status: "error",
          message: isHtml ? "gas_auth_required_or_html_response" : "invalid_upstream_json",
        });
      }

      return res.status(upstream.ok ? 200 : upstream.status).json(parsed);
    } catch {
      return res.status(502).json({ status: "error", message: "upstream_unreachable" });
    }
  });

  // Vite Middleware / Static Files
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const baseName = path.basename(filePath);
          if (
            baseName === "sw.js" ||
            baseName === "index.html" ||
            baseName === "version.json" ||
            baseName === "manifest.json"
          ) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
