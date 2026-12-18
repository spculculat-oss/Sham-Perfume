// @ts-nocheck -- Cloudflare Workers runtime extends the standard WebSocket/Response APIs.
export interface Env {
  GEMINI_API_KEY: string;
  ALLOWED_ORIGINS?: string;
}

const MODEL = "gemini-3.8-live";
const VOICES = new Set(["Charon", "Kore", "Zephyr", "Puck", "Fenrir"]);
const DEFAULT_ORIGINS = [
  "https://spculculat-oss.github.io",
  "https://sham-perfume-49bf.vercel.app",
];

function jsonSocket(socket: WebSocket, payload: Record<string, unknown>) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function instruction(lang: string, mode: string): string {
  if (mode === "workspace") {
    return lang === "ar"
      ? "أنت شاهين، مساعد ذكي عام داخل مساحة محادثة شام. أجب في مختلف المجالات وليس العطور فقط. كن دقيقاً وعملياً، وميّز الحقائق عن التقديرات. لا تدّعِ الوصول إلى معلومات مباشرة أو تنفيذ إجراءات لم تقم بها. تحدث بالعربية المصرية الواضحة ما لم يطلب المستخدم لغة أخرى. اجعل ردودك طبيعية ومختصرة."
      : "You are Shaheen, a general-purpose assistant in Sham's workspace. Answer across topics, not only perfumery. Be accurate and practical, distinguish facts from estimates, and never claim live access or actions you did not perform. Speak naturally and concisely in the requested language.";
  }
  return lang === "ar"
    ? "أنت الخبير شاهين، مستشار العطور في منصة شام. قدّم نصائح عملية ودقيقة حول تركيب العطور والنوتات والتركيزات والخامات. تحدث بالعربية الواضحة وبجمل قصيرة مناسبة للصوت."
    : "You are Shaheen, Sham's perfumery expert. Give practical, accurate advice about perfume formulation, notes, concentrations, and materials. Speak clearly and concisely.";
}

function errorText(lang: string) {
  return lang === "ar" ? "تعذر بدء المكالمة الصوتية المباشرة. حاول مرة أخرى." : "Unable to start the live voice session. Please try again.";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return new Response("ok", { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname !== "/ws/live") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket upgrade required", { status: 426 });
    }

    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS.join(",")).split(",").map(x => x.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) return new Response("Origin not allowed", { status: 403 });
    if (!env.GEMINI_API_KEY?.trim()) return new Response("Live voice is not configured", { status: 503 });

    const lang = (url.searchParams.get("lang") || "ar").slice(0, 12);
    const requestedVoice = url.searchParams.get("voice") || "Charon";
    const voice = VOICES.has(requestedVoice) ? requestedVoice : "Charon";
    const mode = url.searchParams.get("mode") === "workspace" ? "workspace" : "perfumer";

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();

    let upstream: WebSocket | null = null;
    let closed = false;
    let setupReady = false;
    const closeAll = (code = 1000, reason = "Session ended") => {
      if (closed) return;
      closed = true;
      try { upstream?.close(code, reason.slice(0, 120)); } catch { /* already closed */ }
      try { server.close(code, reason.slice(0, 120)); } catch { /* already closed */ }
    };

    server.addEventListener("message", event => {
      if (closed || !upstream || upstream.readyState !== WebSocket.OPEN || !setupReady) return;
      try {
        const message = JSON.parse(String(event.data)) as { type?: string; data?: string; text?: string };
        if (message.type === "audio" && typeof message.data === "string" && message.data.length <= 1_000_000) {
          upstream.send(JSON.stringify({ realtimeInput: { mediaChunks: [{ mimeType: "audio/pcm;rate=16000", data: message.data }] } }));
        } else if (message.type === "audioStreamEnd") {
          upstream.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
        } else if (message.type === "text" && typeof message.text === "string" && message.text.trim()) {
          upstream.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: message.text.trim().slice(0, 1500) }] }], turnComplete: true } }));
        }
      } catch { /* ignore malformed client frames */ }
    });
    server.addEventListener("close", () => closeAll());
    server.addEventListener("error", () => closeAll(1011, "Client socket error"));

    try {
      const endpoint = new URL("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent");
      endpoint.searchParams.set("key", env.GEMINI_API_KEY.trim());
      upstream = new WebSocket(endpoint.toString());
      upstream.addEventListener("open", () => {
        upstream?.send(JSON.stringify({
          setup: {
            model: `models/${MODEL}`,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: { parts: [{ text: instruction(lang, mode) }] },
          },
        }));
      });
      upstream.addEventListener("message", event => {
        if (closed) return;
        try {
          const message = JSON.parse(String(event.data)) as Record<string, any>;
          if (message.setupComplete) {
            setupReady = true;
            jsonSocket(server, { type: "ready", voice, lang });
            return;
          }
          if (message.serverContent) {
            const content = message.serverContent;
            if (content.interrupted) jsonSocket(server, { type: "interrupted" });
            if (content.inputTranscription?.text) jsonSocket(server, { type: "inputTranscript", text: content.inputTranscription.text });
            if (content.outputTranscription?.text) jsonSocket(server, { type: "outputTranscript", text: content.outputTranscription.text });
            for (const part of content.modelTurn?.parts || []) {
              if (part.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("audio/")) {
                jsonSocket(server, { type: "audio", data: part.inlineData.data, mimeType: part.inlineData.mimeType || "audio/pcm;rate=24000" });
              }
            }
            if (content.turnComplete) jsonSocket(server, { type: "turnComplete" });
          }
          if (message.goAway) jsonSocket(server, { type: "warning", message: "The live session will reconnect soon." });
          if (message.error) {
            jsonSocket(server, { type: "error", code: "LIVE_SESSION_ERROR", message: errorText(lang) });
            closeAll(1011, "Provider session error");
          }
        } catch {
          jsonSocket(server, { type: "error", code: "INVALID_PROVIDER_FRAME", message: errorText(lang) });
          closeAll(1011, "Invalid provider response");
        }
      });
      upstream.addEventListener("error", () => {
        jsonSocket(server, { type: "error", code: "LIVE_CONNECT_FAILED", message: errorText(lang) });
        closeAll(1011, "Provider connection failed");
      });
      upstream.addEventListener("close", () => closeAll());
    } catch {
      jsonSocket(server, { type: "error", code: "LIVE_CONNECT_FAILED", message: errorText(lang) });
      closeAll(1011, "Provider connection failed");
    }

    return new Response(null, { status: 101, webSocket: client });
  },
};
