import { createFileRoute } from "@tanstack/react-router";

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_TOKENS_CAP = 2048;
const MAX_MESSAGES_COUNT = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    rateLimitMap.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) return false;
  entry.count += 1;
  return true;
}

function isAuthorizedRequest(request: Request): boolean {
  const auth = request.headers.get("authorization");
  if (auth && auth.startsWith("Bearer ") && auth.length > 16) return true;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "same-origin" || fetchSite === "same-site") return true;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && origin.includes(host)) return true;
  return false;
}

function readServerGatewayKey(): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env["LOVABLE_API_KEY"];
}

export const Route = createFileRoute("/api/liv-ai")({
  server: {
    handlers: {
      GET: async () => {
        const configured = Boolean(readServerGatewayKey());
        return Response.json({
          configured,
          provider: "lovable-gateway",
          requiredSecret: "LOVABLE_API_KEY",
        });
      },
      POST: async ({ request }) => {
        if (!isAuthorizedRequest(request)) {
          return Response.json(
            {
              ok: false,
              errorCode: "UNAUTHORIZED",
              errorMessage: "غير مصرح بالوصول إلى نقطة الذكاء الاصطناعي من هذا المصدر.",
            },
            { status: 401 },
          );
        }

        const clientIp =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "local";
        if (!checkRateLimit(clientIp)) {
          return Response.json(
            {
              ok: false,
              errorCode: "RATE_LIMITED",
              errorMessage: "تم تجاوز الحد المسموح للطلبات. يرجى المحاولة بعد دقيقة.",
            },
            { status: 429 },
          );
        }

        const apiKey = readServerGatewayKey();
        if (!apiKey) {
          return Response.json(
            {
              ok: false,
              errorCode: "CREDENTIALS_MISSING",
              errorMessage:
                "مفتاح LOVABLE_API_KEY غير مضبوط في متغيرات الخادم. أضف المفتاح في Secrets لتفعيل الذكاء السحابي.",
            },
            { status: 503 },
          );
        }

        try {
          const body = (await request.json()) as {
            model?: string;
            systemPrompt?: string;
            messages?: Array<{ role: string; content: string }>;
            temperature?: number;
            maxTokens?: number;
          };

          if (
            !Array.isArray(body.messages) ||
            body.messages.length === 0 ||
            body.messages.length > MAX_MESSAGES_COUNT
          ) {
            return Response.json(
              {
                ok: false,
                errorCode: "VALIDATION_ERROR",
                errorMessage: "صيغة الرسائل غير صالحة أو تتجاوز الحد المسموح.",
              },
              { status: 400 },
            );
          }

          const cappedMaxTokens = Math.min(
            Math.max(1, Number(body.maxTokens ?? 1024) || 1024),
            MAX_TOKENS_CAP,
          );

          const upstreamRes = await fetch(LOVABLE_GATEWAY_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: body.model ?? "google/gemini-2.5-flash",
              temperature: body.temperature ?? 0.2,
              max_tokens: cappedMaxTokens,
              messages: [
                ...(body.systemPrompt ? [{ role: "system", content: body.systemPrompt }] : []),
                ...(body.messages ?? []),
              ],
            }),
            signal: AbortSignal.timeout(18_000),
          });

          if (!upstreamRes.ok) {
            return Response.json(
              {
                ok: false,
                errorCode: upstreamRes.status === 429 ? "RATE_LIMITED" : "UPSTREAM_ERROR",
                errorMessage: `خطأ من بوابة الذكاء الاصطناعي (${upstreamRes.status})`,
              },
              { status: upstreamRes.status },
            );
          }

          const data = (await upstreamRes.json()) as {
            model?: string;
            choices?: Array<{ message?: { content?: string } }>;
            usage?: {
              prompt_tokens?: number;
              completion_tokens?: number;
              total_tokens?: number;
            };
          };

          return Response.json({
            ok: true,
            model: data.model ?? body.model ?? "google/gemini-2.5-flash",
            text: data.choices?.[0]?.message?.content ?? "",
            usage: data.usage
              ? {
                  promptTokens: data.usage.prompt_tokens ?? 0,
                  completionTokens: data.usage.completion_tokens ?? 0,
                  totalTokens: data.usage.total_tokens ?? 0,
                }
              : undefined,
          });
        } catch (err) {
          return Response.json(
            {
              ok: false,
              errorCode: "UPSTREAM_ERROR",
              errorMessage:
                err instanceof Error ? err.message : "فشل الاتصال ببوابة الذكاء الاصطناعي",
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
