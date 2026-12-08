export interface AiProviderConfig {
  providerId: "lovable-gateway" | "custom";
  model: string;
  endpoint: string;
  timeoutMs: number;
  maxRetries: number;
}

export interface AiChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiProviderToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface AiProviderToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AiCompletionRequest {
  systemPrompt: string;
  messages: AiChatTurn[];
  tools?: AiProviderToolSpec[];
  temperature?: number;
  maxTokens?: number;
}

export interface AiCompletionResponse {
  ok: boolean;
  providerId: string;
  model: string;
  text?: string;
  toolCalls?: AiProviderToolCall[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  errorCode?:
    "CREDENTIALS_MISSING" | "PROVIDER_UNAVAILABLE" | "TIMEOUT" | "RATE_LIMITED" | "UPSTREAM_ERROR";
  errorMessage?: string;
}

export interface AiUsageMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  lastError: string | null;
}

export interface AiProviderAdapter {
  readonly id: string;
  isAvailable(): Promise<boolean>;
  complete(request: AiCompletionRequest): Promise<AiCompletionResponse>;
}

export const DEFAULT_AI_PROVIDER_CONFIG: AiProviderConfig = {
  providerId: "lovable-gateway",
  model: "google/gemini-2.5-flash",
  endpoint: "/api/liv-ai",
  timeoutMs: 20_000,
  maxRetries: 1,
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Browser-safe adapter that delegates LLM calls to the server endpoint (`/api/liv-ai`)
 * so provider credentials (such as LOVABLE_API_KEY) never touch client code.
 */
export class ServerGatewayAiProvider implements AiProviderAdapter {
  readonly id: string;
  private readonly config: AiProviderConfig;

  constructor(config: Partial<AiProviderConfig> = {}) {
    this.config = { ...DEFAULT_AI_PROVIDER_CONFIG, ...config };
    this.id = this.config.providerId;
  }

  async isAvailable(): Promise<boolean> {
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    try {
      const res = await fetch(this.config.endpoint, {
        method: "GET",
        signal: AbortSignal.timeout(3_000),
      });
      if (!res.ok) return false;
      const body = (await res.json()) as { configured?: boolean };
      return Boolean(body.configured);
    } catch {
      return false;
    }
  }

  async complete(request: AiCompletionRequest): Promise<AiCompletionResponse> {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return {
        ok: false,
        providerId: this.id,
        model: this.config.model,
        errorCode: "PROVIDER_UNAVAILABLE",
        errorMessage: "الجهاز غير متصل بالإنترنت — تتوفر الأدوات المحلية فقط.",
      };
    }

    let attempt = 0;
    while (attempt <= this.config.maxRetries) {
      try {
        const res = await fetch(this.config.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: this.config.model,
            ...request,
          }),
          signal: AbortSignal.timeout(this.config.timeoutMs),
        });

        const payload = (await res.json().catch(() => ({}))) as Partial<AiCompletionResponse>;

        if (res.status === 503 && payload.errorCode === "CREDENTIALS_MISSING") {
          return {
            ok: false,
            providerId: this.id,
            model: this.config.model,
            errorCode: "CREDENTIALS_MISSING",
            errorMessage:
              payload.errorMessage ??
              "مفتاح LOVABLE_API_KEY غير مضبوط على الخادم. أضف المفتاح في أسرار البيئة لتفعيل الذكاء السحابي.",
          };
        }

        if (res.status === 429) {
          return {
            ok: false,
            providerId: this.id,
            model: this.config.model,
            errorCode: "RATE_LIMITED",
            errorMessage: "تم تجاوز حد الطلبات مؤقتاً لمزود الذكاء الاصطناعي.",
          };
        }

        if (!res.ok || !payload.ok) {
          if (res.status >= 500 && attempt < this.config.maxRetries) {
            attempt += 1;
            await sleep(400 * attempt);
            continue;
          }
          return {
            ok: false,
            providerId: this.id,
            model: this.config.model,
            errorCode: payload.errorCode ?? "UPSTREAM_ERROR",
            errorMessage:
              payload.errorMessage ?? `فشل الاتصال بمزود الذكاء الاصطناعي (${res.status}).`,
          };
        }

        return {
          ok: true,
          providerId: this.id,
          model: payload.model ?? this.config.model,
          text: payload.text,
          toolCalls: payload.toolCalls,
          usage: payload.usage,
        };
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === "TimeoutError";
        if (!isTimeout && attempt < this.config.maxRetries) {
          attempt += 1;
          await sleep(400 * attempt);
          continue;
        }
        return {
          ok: false,
          providerId: this.id,
          model: this.config.model,
          errorCode: isTimeout ? "TIMEOUT" : "PROVIDER_UNAVAILABLE",
          errorMessage: isTimeout
            ? "انتهت مهلة الاتصال بمزود الذكاء الاصطناعي."
            : "تعذر الوصول إلى بوابة الذكاء الاصطناعي على الخادم.",
        };
      }
    }

    return {
      ok: false,
      providerId: this.id,
      model: this.config.model,
      errorCode: "PROVIDER_UNAVAILABLE",
      errorMessage: "تعذر إتمام الطلب مع مزود الذكاء الاصطناعي.",
    };
  }
}

/** Coordinates active AI provider selection and tracks runtime usage/token metrics. */
export class AiProviderManager {
  private adapter: AiProviderAdapter;
  private metrics: AiUsageMetrics = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    lastError: null,
  };

  constructor(adapter: AiProviderAdapter = new ServerGatewayAiProvider()) {
    this.adapter = adapter;
  }

  setProvider(adapter: AiProviderAdapter) {
    this.adapter = adapter;
  }

  getProviderId(): string {
    return this.adapter.id;
  }

  isAvailable(): Promise<boolean> {
    return this.adapter.isAvailable();
  }

  getUsageMetrics(): AiUsageMetrics {
    return { ...this.metrics };
  }

  async complete(request: AiCompletionRequest): Promise<AiCompletionResponse> {
    this.metrics.totalRequests += 1;
    const response = await this.adapter.complete(request);
    if (response.ok) {
      this.metrics.successfulRequests += 1;
      if (response.usage) {
        this.metrics.promptTokens += response.usage.promptTokens;
        this.metrics.completionTokens += response.usage.completionTokens;
        this.metrics.totalTokens += response.usage.totalTokens;
      }
    } else {
      this.metrics.failedRequests += 1;
      this.metrics.lastError = response.errorMessage ?? response.errorCode ?? "Unknown error";
    }
    return response;
  }
}
