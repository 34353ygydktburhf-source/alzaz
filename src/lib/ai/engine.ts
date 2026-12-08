import type { QueryClient } from "@tanstack/react-query";
import { ContextProcessor } from "@/lib/ai/context-processor";
import { ConversationService } from "@/lib/ai/conversations";
import { getModuleGuide } from "@/lib/ai/guide-knowledge";
import { handleLensCommand } from "@/lib/ai/lens-handlers";
import { buildLivAiSystemPrompt } from "@/lib/ai/prompt";
import { AiProviderManager } from "@/lib/ai/provider";
import {
  type AiActionBridge,
  type AiToolExecutionContext,
  type AiToolExecutionOutcome,
  AiToolRegistry,
} from "@/lib/ai/tool-registry";
import { createLivAiToolRegistry } from "@/lib/ai/tools";
import type { AiApplicationContext, AiMode, AiStructuredPayload } from "@/lib/ai/types";
import { formatMoney } from "@/lib/format";
import { detectSocialPlatformFromText } from "@/lib/social-links";

export interface LivAiPendingConfirmation {
  toolName: string;
  input: Record<string, unknown>;
  description: string;
  preview?: string;
}

export interface LivAiEngineReply {
  ok: boolean;
  conversationId: string;
  reply: string;
  source: "local" | "cloud" | "error";
  toolsUsed: string[];
  structured?: AiStructuredPayload;
  pendingConfirmation?: LivAiPendingConfirmation;
  errorCode?: string;
}

export interface LivAiProcessInput {
  message: string;
  appContext: AiApplicationContext;
  conversationId?: string;
  mode?: AiMode;
  actionBridge?: AiActionBridge;
}

function normalizeDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function parseSafeArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, "");
  if (!/^[0-9+\-*/().]+$/.test(cleaned) || !/[+\-*/]/.test(cleaned)) return null;
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`) as () => unknown;
    const val = fn();
    return typeof val === "number" && Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  } catch {
    return null;
  }
}

function extractEntityKeyword(text: string, fillerWords: string[]): string {
  let cleaned = text.replace(/[؟?!.,،]/g, " ").trim();
  for (const word of fillerWords) {
    cleaned = cleaned.replace(new RegExp(`(^|\\s)${word}(?=\\s|$)`, "gi"), " ");
  }
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => token.replace(/^(?:وال|بال|لل|ال)(?=\S{2,})/, ""))
    .join(" ")
    .trim();
}

export class LivAiEngine {
  readonly registry: AiToolRegistry;
  readonly conversations: ConversationService;
  readonly contextProcessor: ContextProcessor;
  readonly providerManager: AiProviderManager;
  private readonly queryClient: QueryClient;

  constructor(deps: {
    queryClient: QueryClient;
    registry?: AiToolRegistry;
    conversations?: ConversationService;
    contextProcessor?: ContextProcessor;
    providerManager?: AiProviderManager;
  }) {
    this.queryClient = deps.queryClient;
    this.registry = deps.registry ?? createLivAiToolRegistry();
    this.conversations = deps.conversations ?? new ConversationService();
    this.contextProcessor = deps.contextProcessor ?? new ContextProcessor();
    this.providerManager = deps.providerManager ?? new AiProviderManager();
  }

  async processMessage(input: LivAiProcessInput): Promise<LivAiEngineReply> {
    const trimmed = normalizeDigits(input.message).trim();
    const staffId = input.appContext.staff?.id ?? "anonymous";
    const convId =
      input.conversationId && this.conversations.get(staffId, input.conversationId)
        ? input.conversationId
        : this.conversations.create(staffId).id;

    if (!trimmed) {
      return {
        ok: false,
        conversationId: convId,
        reply: "اكتب سؤالك أو طلبك أولاً عشان أقدر أساعدك.",
        source: "error",
        toolsUsed: [],
        errorCode: "EMPTY_MESSAGE",
      };
    }

    if (!input.appContext.staff) {
      return {
        ok: false,
        conversationId: convId,
        reply: "يجب تسجيل الدخول أولاً قبل استخدام LIV AI.",
        source: "error",
        toolsUsed: [],
        errorCode: "UNAUTHENTICATED",
      };
    }

    const mode: AiMode = input.mode ?? "chat";
    this.conversations.appendMessage(staffId, convId, {
      role: "user",
      content: input.message.trim(),
      mode,
    });

    const followUp = this.conversations.getFollowUp(convId);
    const processed = this.contextProcessor.process(input.appContext, followUp);

    const execCtx: AiToolExecutionContext = {
      queryClient: this.queryClient,
      appContext: processed.sanitized,
      confirmed: false,
      actionBridge: input.actionBridge,
    };

    const localResult = await this.tryLocalExecution(trimmed, convId, execCtx, processed.followUp);
    if (localResult) {
      if (localResult.ok) {
        this.conversations.appendMessage(staffId, convId, {
          role: "assistant",
          content: localResult.reply,
          mode,
          structured: localResult.structured,
          toolsUsed: localResult.toolsUsed,
        });
      } else {
        this.conversations.appendMessage(
          staffId,
          convId,
          this.conversations.createErrorMessage(localResult.reply, mode),
        );
      }
      return localResult;
    }

    // Cloud reasoning fallback (never simulates fake success)
    const permittedTools = this.registry.listAuthorized(processed.sanitized.staff?.roles ?? []);
    const systemPrompt = buildLivAiSystemPrompt(
      processed.sanitized,
      permittedTools.map((t) => t.name),
    );
    const recentTurns = this.conversations.buildRecentTurns(staffId, convId, 8);

    const completion = await this.providerManager.complete({
      systemPrompt,
      messages: recentTurns,
      tools: permittedTools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: {},
      })),
    });

    if (!completion.ok) {
      const errorReply =
        completion.errorCode === "CREDENTIALS_MISSING"
          ? "السؤال ده محتاج تفعيل الذكاء السحابي (LOVABLE_API_KEY). حالياً أقدر أجاوبك فوراً على أسعار المنتجات، المخزون، الفواتير، العملاء، المبيعات، وأي عملية حسابية."
          : (completion.errorMessage ??
            "تعذر الاتصال بالذكاء السحابي حالياً، تقدر تسألني عن الأسعار أو المخزون أو الفواتير أو الحسابات محلياً.");
      this.conversations.appendMessage(
        staffId,
        convId,
        this.conversations.createErrorMessage(errorReply, mode),
      );
      return {
        ok: false,
        conversationId: convId,
        reply: errorReply,
        source: "error",
        toolsUsed: [],
        errorCode: completion.errorCode ?? "PROVIDER_UNAVAILABLE",
      };
    }

    const toolsUsed: string[] = [];
    if (completion.toolCalls?.length) {
      for (const call of completion.toolCalls.slice(0, 4)) {
        const outcome = await this.registry.execute(call.name, call.arguments, execCtx);
        toolsUsed.push(call.name);
        if (outcome.requiresConfirmation) {
          const toolDef = this.registry.get(call.name);
          return {
            ok: true,
            conversationId: convId,
            reply: outcome.error ?? "هذه العملية تتطلب تأكيداً صريحاً قبل التنفيذ.",
            source: "cloud",
            toolsUsed,
            pendingConfirmation: {
              toolName: call.name,
              input: call.arguments,
              description: toolDef?.description ?? call.name,
            },
          };
        }
      }
    }

    const replyText = completion.text?.trim() || "تمت معالجة طلبك عبر LIV AI.";
    this.conversations.appendMessage(staffId, convId, {
      role: "assistant",
      content: replyText,
      mode,
      toolsUsed,
    });

    return {
      ok: true,
      conversationId: convId,
      reply: replyText,
      source: "cloud",
      toolsUsed,
    };
  }

  async confirmAction(input: {
    pending: LivAiPendingConfirmation;
    appContext: AiApplicationContext;
    conversationId: string;
    actionBridge?: AiActionBridge;
  }): Promise<AiToolExecutionOutcome> {
    const processed = this.contextProcessor.process(input.appContext, null);
    const outcome = await this.registry.execute(input.pending.toolName, input.pending.input, {
      queryClient: this.queryClient,
      appContext: processed.sanitized,
      confirmed: true,
      actionBridge: input.actionBridge,
    });

    const staffId = processed.sanitized.staff?.id ?? "anonymous";
    this.conversations.appendMessage(staffId, input.conversationId, {
      role: outcome.ok ? "assistant" : "system",
      content: outcome.ok
        ? `تم تنفيذ العملية بنجاح: ${input.pending.description}`
        : (outcome.error ?? `فشل تنفيذ العملية: ${input.pending.description}`),
      mode: "live",
      toolsUsed: [input.pending.toolName],
    });

    return outcome;
  }

  private async tryLocalExecution(
    text: string,
    convId: string,
    ctx: AiToolExecutionContext,
    followUp: ReturnType<ConversationService["getFollowUp"]>,
  ): Promise<LivAiEngineReply | null> {
    const lower = text.toLowerCase();

    // 0. Direct Lens entity/action inspection (`lens:action:<action>:<type>:<id>` or `lens:inspect:<type>:<id>`)
    const lensOutcome = await handleLensCommand(text, this.registry, ctx);
    if (lensOutcome) {
      return {
        conversationId: convId,
        ...lensOutcome,
      };
    }

    // 0b. Page Reference Guide ("دليل الصفحة" / "اشرح هذه الصفحة")
    if (
      lower.includes("دليل الصفحة") ||
      lower.includes("دليل الشاشة") ||
      lower.includes("اشرح الصفحة") ||
      lower.includes("اشرح هذه الصفحة") ||
      lower.includes("شرح الصفحة") ||
      lower.includes("الكتاب المرجعي")
    ) {
      const guide = getModuleGuide(ctx.appContext.module);
      const bullets = guide.items
        .map((item) => `- **${item.title}:** ${item.whatItDoes}\n  - *التأثير:* ${item.impact}`)
        .join("\n");
      return {
        ok: true,
        conversationId: convId,
        reply: `**الكتاب المرجعي — ${guide.pageTitle}**\n${guide.summary}\n\n${bullets}`,
        source: "local",
        toolsUsed: [],
      };
    }

    // 0c. External Social Platform Command (WhatsApp, Telegram, Facebook, Instagram)
    const socialPlatform = detectSocialPlatformFromText(text);
    if (socialPlatform) {
      const openInvoiceCount = ctx.appContext.activeSlice?.activeInvoice?.itemCount ?? 0;
      if (openInvoiceCount > 0) {
        return {
          ok: true,
          conversationId: convId,
          reply: `توجد فاتورة مفتوحة حالياً في السلة (${openInvoiceCount} أصناف). يرجى إتمام البيع أو تعليق الفاتورة أولاً قبل الخروج لفتح **${socialPlatform.label}**.`,
          source: "local",
          toolsUsed: [],
        };
      }
      ctx.actionBridge?.openSocialPlatform?.(socialPlatform.id);
      return {
        ok: true,
        conversationId: convId,
        reply: `جاري فتح **${socialPlatform.label}** في نافذة خارجية (التطبيق المثبت أو رابط الويب تلقائياً).`,
        source: "local",
        toolsUsed: [],
      };
    }

    // 1. Multi-step analysis: low sales + high inventory
    if (
      (lower.includes("مبيعات") &&
        (lower.includes("قليلة") || lower.includes("ضعيفة")) &&
        lower.includes("مخزون")) ||
      (lower.includes("low sales") && lower.includes("high inventory"))
    ) {
      const bestRes = await this.registry.execute(
        "getBestSellingProducts",
        { period: "30d", limit: 30 },
        ctx,
      );
      if (!bestRes.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: bestRes.error ?? "غير مصرح لك بعرض تحليل المبيعات.",
          source: "error",
          toolsUsed: ["getBestSellingProducts"],
          errorCode: bestRes.deniedReason,
        };
      }
      const prodRes = await this.registry.execute(
        "searchProducts",
        { onlyAvailable: true, limit: 50 },
        ctx,
      );
      const topProducts =
        (bestRes.data as { items: Array<{ productId: string; qty: number }> })?.items ?? [];
      const salesById = new Map(topProducts.map((item) => [item.productId, item.qty]));
      const allProducts =
        (
          prodRes.data as {
            items: Array<{
              id: string;
              name: string;
              price: number;
              stock: number;
              minStock: number;
              unit: string;
            }>;
          }
        )?.items ?? [];

      const slowHighStock = allProducts
        .filter((p) => p.stock >= Math.max(p.minStock * 2, 10) && (salesById.get(p.id) ?? 0) <= 2)
        .slice(0, 8);

      const facts = slowHighStock.length
        ? slowHighStock
            .map(
              (p) =>
                `- ${p.name}: المخزون ${p.stock} ${p.unit} | المبيعات (30 يوم): ${salesById.get(p.id) ?? 0}`,
            )
            .join("\n")
        : "لا توجد منتجات بمخزون مرتفع ومبيعات منخفضة وفق البيانات الحالية.";

      return {
        ok: true,
        conversationId: convId,
        reply: `**الحقائق المسترجعة (آخر 30 يوم):**\n${facts}\n\n**توصية مقترحة:** يمكنك مراجعة أسعار هذه الأصناف أو عمل خصم ترويجي لتنشيط حركتها.`,
        source: "local",
        toolsUsed: ["getBestSellingProducts", "searchProducts"],
        structured: {
          kind: "products",
          title: "منتجات بمخزون مرتفع ومبيعات منخفضة",
          items: slowHighStock.map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            stock: p.stock,
            unit: p.unit,
          })),
        },
      };
    }

    // 2. Follow-up: "Which of them have the highest sales?"
    if (
      followUp?.lastProductIds?.length &&
      (lower.includes("أعلى مبيعا") ||
        lower.includes("اعلى مبيعا") ||
        lower.includes("الأكثر مبيعا") ||
        lower.includes("highest sales") ||
        lower.includes("best selling"))
    ) {
      const bestRes = await this.registry.execute(
        "getBestSellingProducts",
        { period: "30d", limit: 30 },
        ctx,
      );
      if (!bestRes.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: bestRes.error ?? "غير مصرح لك بعرض تقارير المبيعات.",
          source: "error",
          toolsUsed: ["getBestSellingProducts"],
          errorCode: bestRes.deniedReason,
        };
      }
      const salesItems = (
        bestRes.data as {
          items: Array<{ productId: string; name: string; qty: number; revenue: number }>;
        }
      ).items;
      const followSet = new Set(followUp.lastProductIds);
      const matched = salesItems
        .filter((s) => followSet.has(s.productId))
        .sort((a, b) => b.qty - a.qty);
      const reply = matched.length
        ? "الأعلى مبيعاً من القائمة السابقة:\n" +
          matched.map((m) => `- ${m.name}: ${m.qty} وحدة (${formatMoney(m.revenue)})`).join("\n")
        : "لم تُسجّل مبيعات خلال آخر 30 يوم للأصناف المحددة في البحث السابق.";
      return {
        ok: true,
        conversationId: convId,
        reply,
        source: "local",
        toolsUsed: ["getBestSellingProducts"],
      };
    }

    // 3. Follow-up: "only available products" referencing prior product search
    if (
      followUp?.lastProductIds?.length &&
      (lower.includes("المتاح فقط") ||
        lower.includes("المتاحة فقط") ||
        lower.includes("الموجود فقط") ||
        lower.includes("only available"))
    ) {
      const res = await this.registry.execute(
        "searchProducts",
        {
          productIds: followUp.lastProductIds,
          onlyAvailable: true,
          maxPrice: followUp.lastProductQuery?.maxPrice,
        },
        ctx,
      );
      if (!res.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "تعذر الفحص.",
          source: "error",
          toolsUsed: ["searchProducts"],
        };
      }
      const items = (
        res.data as {
          items: Array<{ id: string; name: string; price: number; stock: number; unit: string }>;
        }
      ).items;
      this.conversations.setFollowUp(convId, {
        ...followUp,
        lastProductIds: items.map((i) => i.id),
      });
      const list = items.length
        ? items
            .map((p) => `- ${p.name}: ${formatMoney(p.price)} (متاح: ${p.stock} ${p.unit})`)
            .join("\n")
        : "لا توجد أصناف متاحة في المخزون من القائمة السابقة حالياً.";
      return {
        ok: true,
        conversationId: convId,
        reply: `الأصناف المتاحة حالياً في المخزون من البحث السابق:\n${list}`,
        source: "local",
        toolsUsed: ["searchProducts"],
        structured: { kind: "products", title: "الأصناف المتاحة", items },
      };
    }

    // 4. Inventory threshold query (e.g. "Show products with stock below 5" / "المخزون أقل من 5")
    const stockBelowMatch = text.match(
      /(?:stock|مخزون|رصيد|كمية).*?(?:below|under|less than|أقل من|اقل من|تحت)\s*(\d+(?:\.\d+)?)/i,
    );
    if (stockBelowMatch) {
      const threshold = Number(stockBelowMatch[1]);
      const res = await this.registry.execute("searchProducts", { limit: 50 }, ctx);
      if (!res.ok)
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "خطأ",
          source: "error",
          toolsUsed: ["searchProducts"],
        };
      const all = (
        res.data as {
          items: Array<{ id: string; name: string; price: number; stock: number; unit: string }>;
        }
      ).items;
      const items = all.filter((p) => p.stock < threshold);
      this.conversations.setFollowUp(convId, { lastProductIds: items.map((i) => i.id) });
      return {
        ok: true,
        conversationId: convId,
        reply: items.length
          ? `المنتجات التي رصيدها أقل من ${threshold}:\n` +
            items.map((p) => `- ${p.name}: ${p.stock} ${p.unit}`).join("\n")
          : `لا توجد منتجات برصيد أقل من ${threshold}.`,
        source: "local",
        toolsUsed: ["searchProducts"],
        structured: { kind: "products", title: `المخزون أقل من ${threshold}`, items },
      };
    }

    // 5. Product search below price ceiling
    const priceCeilingMatch = text.match(/(?:أقل من|اقل من|تحت|below|under)\s*(\d+(?:\.\d+)?)/i);
    if (
      priceCeilingMatch &&
      (lower.includes("منتج") ||
        lower.includes("أصناف") ||
        lower.includes("اصناف") ||
        lower.includes("product"))
    ) {
      const maxPrice = Number(priceCeilingMatch[1]);
      const res = await this.registry.execute("searchProducts", { maxPrice, limit: 25 }, ctx);
      if (!res.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "تعذر البحث.",
          source: "error",
          toolsUsed: ["searchProducts"],
        };
      }
      const items = (
        res.data as {
          items: Array<{ id: string; name: string; price: number; stock: number; unit: string }>;
        }
      ).items;
      this.conversations.setFollowUp(convId, {
        lastProductIds: items.map((i) => i.id),
        lastProductQuery: { maxPrice },
      });
      return {
        ok: true,
        conversationId: convId,
        reply: items.length
          ? `المنتجات بسعر حتى ${formatMoney(maxPrice)}:\n` +
            items
              .map((p) => `- ${p.name}: ${formatMoney(p.price)} (${p.stock} ${p.unit})`)
              .join("\n")
          : `لا توجد منتجات بسعر أقل من أو يساوي ${formatMoney(maxPrice)}.`,
        source: "local",
        toolsUsed: ["searchProducts"],
        structured: { kind: "products", title: `منتجات حتى ${formatMoney(maxPrice)}`, items },
      };
    }

    // 6. Low stock products
    if (
      lower.includes("نواقص") ||
      lower.includes("قريب من النفاد") ||
      lower.includes("low stock")
    ) {
      const res = await this.registry.execute("getLowStockProducts", { limit: 15 }, ctx);
      if (!res.ok)
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "خطأ",
          source: "error",
          toolsUsed: ["getLowStockProducts"],
        };
      const items = (
        res.data as {
          items: Array<{ id: string; name: string; stock: number; minStock: number; unit: string }>;
        }
      ).items;
      this.conversations.setFollowUp(convId, { lastProductIds: items.map((i) => i.id) });
      return {
        ok: true,
        conversationId: convId,
        reply: items.length
          ? `نواقص المخزون الحالية (${items.length}):\n` +
            items
              .map((i) => `- ${i.name}: المتاح ${i.stock} ${i.unit} (الحد الأدنى ${i.minStock})`)
              .join("\n")
          : "ممتاز! لا توجد نواقص مخزون حالياً.",
        source: "local",
        toolsUsed: ["getLowStockProducts"],
      };
    }

    // 7. Active invoice or selected invoice total
    if (
      lower.includes("how much is the total") ||
      lower.includes("invoice total") ||
      lower.includes("الإجمالي كام") ||
      lower.includes("اجمالي الفاتورة") ||
      lower.includes("إجمالي الفاتورة")
    ) {
      const activeInv = ctx.appContext.activeSlice?.activeInvoice;
      if (activeInv) {
        return {
          ok: true,
          conversationId: convId,
          reply: `إجمالي الفاتورة النشطة الحالية: ${formatMoney(activeInv.total)} (${activeInv.itemCount} صنف).`,
          source: "local",
          toolsUsed: [],
          structured: {
            kind: "metrics",
            title: "الفاتورة النشطة",
            metrics: [
              { label: "عدد الأصناف", value: String(activeInv.itemCount) },
              { label: "المجموع الفرعي", value: formatMoney(activeInv.subtotal) },
              { label: "الخصم", value: formatMoney(activeInv.discountValue) },
              { label: "الإجمالي", value: formatMoney(activeInv.total) },
            ],
          },
        };
      }
      if (ctx.appContext.activeSlice?.selectedInvoiceNo) {
        const res = await this.registry.execute(
          "getInvoiceSummary",
          { invoiceNo: ctx.appContext.activeSlice.selectedInvoiceNo },
          ctx,
        );
        if (res.ok) {
          const d = res.data as {
            invoiceNo: number;
            total: number;
            paid: number;
            discount: number;
            itemCount: number;
            paymentMethod: string;
          };
          return {
            ok: true,
            conversationId: convId,
            reply: `إجمالي الفاتورة #${d.invoiceNo}: ${formatMoney(d.total)}.`,
            source: "local",
            toolsUsed: ["getInvoiceSummary"],
            structured: { kind: "invoice", ...d },
          };
        }
      }
    }

    // 8. Invoice lookup
    const invMatch = text.match(/(?:فاتورة|invoice)\s*#?\s*(\d+)/i);
    if (invMatch) {
      const invoiceNo = Number(invMatch[1]);
      const res = await this.registry.execute("getInvoiceSummary", { invoiceNo }, ctx);
      if (!res.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "الفاتورة غير موجودة.",
          source: "error",
          toolsUsed: ["getInvoiceSummary"],
        };
      }
      const d = res.data as {
        invoiceNo: number;
        total: number;
        paid: number;
        discount: number;
        itemCount: number;
        paymentMethod: string;
      };
      return {
        ok: true,
        conversationId: convId,
        reply: `ملخص الفاتورة #${d.invoiceNo}: الإجمالي ${formatMoney(d.total)} (${d.paymentMethod}).`,
        source: "local",
        toolsUsed: ["getInvoiceSummary"],
        structured: { kind: "invoice", ...d },
      };
    }

    // 9. Controlled Action: Add product to active invoice
    const addMatch = text.match(
      /(?:أضف|اضف|ضيف|add)\s+(.+?)\s+(?:إلى الفاتورة|الى الفاتورة|للفاتورة|to invoice)/i,
    );
    if (addMatch) {
      const query = (addMatch[1] ?? "").trim();
      const prodRes = await this.registry.execute(
        "searchProducts",
        { query, onlyAvailable: true, limit: 1 },
        ctx,
      );
      const items =
        (prodRes.data as { items?: Array<{ id: string; name: string; price: number }> })?.items ??
        [];
      const target = items[0];
      if (!target) {
        return {
          ok: false,
          conversationId: convId,
          reply: `لم أجد منتجاً متاحاً باسم "${query}".`,
          source: "error",
          toolsUsed: ["searchProducts"],
        };
      }
      const check = await this.registry.execute(
        "addProductToInvoice",
        { productId: target.id, quantity: 1 },
        ctx,
      );
      if (check.requiresConfirmation) {
        return {
          ok: true,
          conversationId: convId,
          reply: `جاهز لإضافة **${target.name}** (${formatMoney(target.price)}) إلى الفاتورة النشطة.`,
          source: "local",
          toolsUsed: ["searchProducts", "addProductToInvoice"],
          pendingConfirmation: {
            toolName: "addProductToInvoice",
            input: { productId: target.id, quantity: 1 },
            description: `إضافة ${target.name} (1 وحدة) إلى الفاتورة النشطة`,
            preview: `${target.name} — ${formatMoney(target.price)}`,
          },
        };
      }
    }

    // 10. Daily sales / Sales analytics / Best selling / Cash drawer / Profit / Expenses
    if (
      lower.includes("الأكثر مبيعا") ||
      lower.includes("الاكثر مبيعا") ||
      lower.includes("تحليل المبيعات") ||
      lower.includes("أداء المبيعات") ||
      lower.includes("best selling")
    ) {
      const bestRes = await this.registry.execute(
        "getBestSellingProducts",
        { period: "30d", limit: 6 },
        ctx,
      );
      if (!bestRes.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: bestRes.error ?? "غير مصرح لك بعرض تحليلات المبيعات.",
          source: "error",
          toolsUsed: ["getBestSellingProducts"],
          errorCode: bestRes.deniedReason,
        };
      }
      const items = (
        bestRes.data as { items: Array<{ name: string; qty: number; revenue: number }> }
      ).items;
      const totalRev = items.reduce((s, i) => s + i.revenue, 0);
      return {
        ok: true,
        conversationId: convId,
        reply: items.length
          ? `أفضل ${items.length} أصناف مبيعاً (آخر 30 يوم) بإجمالي إيراد ${formatMoney(totalRev)}:`
          : "لا توجد مبيعات مسجلة خلال آخر 30 يوم.",
        source: "local",
        toolsUsed: ["getBestSellingProducts"],
        structured: items.length
          ? {
              kind: "chart",
              title: "الأكثر مبيعاً (آخر 30 يوم)",
              subtitle: `الإجمالي: ${formatMoney(totalRev)}`,
              chartType: "bar",
              points: items.map((i) => ({
                label: i.name,
                value: i.revenue,
                formattedValue: `${formatMoney(i.revenue)} (${i.qty})`,
              })),
            }
          : undefined,
      };
    }

    if (
      lower.includes("مبيعات اليوم") ||
      lower.includes("مبيعات النهاردة") ||
      lower.includes("daily sales")
    ) {
      const res = await this.registry.execute("getDailySales", {}, ctx);
      const d = res.data as { count: number; total: number } | undefined;
      if (!res.ok || !d)
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "تعذر جلب مبيعات اليوم.",
          source: "error",
          toolsUsed: ["getDailySales"],
        };

      const avg = d.count > 0 ? Math.round((d.total / d.count) * 100) / 100 : 0;
      const summaryRes = await this.registry.execute("getSalesSummary", { period: "7d" }, ctx);
      const toolsUsed = ["getDailySales"];
      if (summaryRes.ok && summaryRes.data) {
        toolsUsed.push("getSalesSummary");
        const sData = summaryRes.data as {
          netSales: number;
          paymentBreakdown: Array<{ method: string; amount: number; count: number }>;
        };
        const topChannels = sData.paymentBreakdown.filter((c) => c.amount > 0).slice(0, 5);
        return {
          ok: true,
          conversationId: convId,
          reply: `مبيعات اليوم: ${d.count} فاتورة بإجمالي ${formatMoney(d.total)} (متوسط الفاتورة ${formatMoney(avg)}).`,
          source: "local",
          toolsUsed,
          structured: topChannels.length
            ? {
                kind: "chart",
                title: "مبيعات اليوم وتوزيع القنوات (7 أيام)",
                chartType: "bar",
                points: topChannels.map((c) => ({
                  label: c.method,
                  value: c.amount,
                  formattedValue: formatMoney(c.amount),
                })),
                insights: [
                  { label: "فواتير اليوم", value: String(d.count) },
                  { label: "متوسط الفاتورة", value: formatMoney(avg) },
                  { label: "صافي 7 أيام", value: formatMoney(sData.netSales) },
                ],
              }
            : {
                kind: "metrics",
                title: "مبيعات اليوم",
                metrics: [
                  { label: "عدد الفواتير", value: String(d.count) },
                  { label: "إجمالي المبيعات", value: formatMoney(d.total) },
                  { label: "متوسط الفاتورة", value: formatMoney(avg) },
                ],
              },
        };
      }

      return {
        ok: true,
        conversationId: convId,
        reply: `مبيعات اليوم: ${d.count} فاتورة بإجمالي ${formatMoney(d.total)} (متوسط الفاتورة ${formatMoney(avg)}).`,
        source: "local",
        toolsUsed,
        structured: {
          kind: "metrics",
          title: "مبيعات اليوم",
          metrics: [
            { label: "عدد الفواتير", value: String(d.count) },
            { label: "إجمالي المبيعات", value: formatMoney(d.total) },
            { label: "متوسط الفاتورة", value: formatMoney(avg) },
          ],
        },
      };
    }

    if (lower.includes("درج") || lower.includes("كاش الوردية") || lower.includes("cash register")) {
      const res = await this.registry.execute("getCashRegisterSummary", {}, ctx);
      if (!res.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "غير مصرح.",
          source: "error",
          toolsUsed: ["getCashRegisterSummary"],
          errorCode: res.deniedReason,
        };
      }
      const d = res.data as { hasOpenShift: boolean; expectedCash?: number; message?: string };
      return {
        ok: true,
        conversationId: convId,
        reply: d.hasOpenShift
          ? `النقدية المتوقعة في الدرج للوردية المفتوحة: ${formatMoney(d.expectedCash ?? 0)}.`
          : (d.message ?? "لا توجد وردية مفتوحة."),
        source: "local",
        toolsUsed: ["getCashRegisterSummary"],
      };
    }

    if (
      lower.includes("الربح") ||
      lower.includes("الأرباح") ||
      lower.includes("الارباح") ||
      lower.includes("هامش الربح") ||
      lower.includes("profit") ||
      lower.includes("purchase cost") ||
      lower.includes("تكلفة الشراء")
    ) {
      const res = await this.registry.execute("getProfitSummary", { period: "30d" }, ctx);
      if (!res.ok) {
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "غير مصرح لك بعرض تقارير الأرباح أو التكلفة.",
          source: "error",
          toolsUsed: ["getProfitSummary"],
          errorCode: res.deniedReason,
        };
      }
      const d = res.data as {
        netSales: number;
        totalCost: number;
        netProfit: number;
        profitMarginPercent: number;
      };
      const summaryRes = await this.registry.execute("getSalesSummary", { period: "30d" }, ctx);
      const channels =
        summaryRes.ok && summaryRes.data
          ? (
              summaryRes.data as { paymentBreakdown: Array<{ method: string; amount: number }> }
            ).paymentBreakdown
              .filter((c) => c.amount > 0)
              .slice(0, 4)
          : [];
      return {
        ok: true,
        conversationId: convId,
        reply: `ملخص الأرباح (آخر 30 يوم): صافي الربح ${formatMoney(d.netProfit)} من صافي مبيعات ${formatMoney(d.netSales)} (هامش ربح ${d.profitMarginPercent}%).`,
        source: "local",
        toolsUsed: channels.length ? ["getProfitSummary", "getSalesSummary"] : ["getProfitSummary"],
        structured: channels.length
          ? {
              kind: "chart",
              title: "تحليل الأرباح وقنوات الدفع (30 يوم)",
              chartType: "bar",
              points: channels.map((c) => ({
                label: c.method,
                value: c.amount,
                formattedValue: formatMoney(c.amount),
              })),
              insights: [
                { label: "صافي المبيعات", value: formatMoney(d.netSales) },
                { label: "التكلفة", value: formatMoney(d.totalCost) },
                { label: "صافي الربح", value: formatMoney(d.netProfit) },
                { label: "هامش الربح", value: `${d.profitMarginPercent}%` },
              ],
            }
          : {
              kind: "metrics",
              title: "ملخص الأرباح (30 يوم)",
              metrics: [
                { label: "صافي المبيعات", value: formatMoney(d.netSales) },
                { label: "التكلفة", value: formatMoney(d.totalCost) },
                { label: "صافي الربح", value: formatMoney(d.netProfit) },
                { label: "هامش الربح", value: `${d.profitMarginPercent}%` },
              ],
            },
      };
    }

    if (lower.includes("المصروفات") || lower.includes("expenses")) {
      const res = await this.registry.execute("getExpensesSummary", {}, ctx);
      return {
        ok: res.ok,
        conversationId: convId,
        reply: res.error ?? "تعذر استرجاع المصروفات.",
        source: res.ok ? "local" : "error",
        toolsUsed: ["getExpensesSummary"],
      };
    }

    // 11. Outstanding customer balances
    if (
      lower.includes("الآجل") ||
      lower.includes("الاجل") ||
      lower.includes("عليهم فلوس") ||
      lower.includes("outstanding balance")
    ) {
      const res = await this.registry.execute("getOutstandingBalance", {}, ctx);
      if (!res.ok)
        return {
          ok: false,
          conversationId: convId,
          reply: res.error ?? "تعذر جلب الأرصدة.",
          source: "error",
          toolsUsed: ["getOutstandingBalance"],
        };
      const d = res.data as { customersWithDueCount: number; totalDue: number };
      return {
        ok: true,
        conversationId: convId,
        reply: `إجمالي الأرصدة الآجلة المستحقة: ${formatMoney(d.totalDue)} على ${d.customersWithDueCount} عميل.`,
        source: "local",
        toolsUsed: ["getOutstandingBalance"],
      };
    }

    // 12. Deterministic calculations (Arabic & English + shorthand `800 - 15%`)
    const shortDiscountMatch = text.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*%/);
    const discountEnMatch = text.match(
      /(\d+(?:\.\d+)?)\s*%\s*discount\s*(?:on|of)\s*(\d+(?:\.\d+)?)/i,
    );
    const discountArMatch = text.match(
      /خصم\s*(\d+(?:\.\d+)?)\s*%\s*(?:على|من)?\s*(\d+(?:\.\d+)?)/i,
    );
    if (shortDiscountMatch || discountArMatch || discountEnMatch) {
      const value = shortDiscountMatch
        ? Number(shortDiscountMatch[2])
        : Number((discountArMatch ?? discountEnMatch)![1]);
      const amount = shortDiscountMatch
        ? Number(shortDiscountMatch[1])
        : Number((discountArMatch ?? discountEnMatch)![2]);
      const res = await this.registry.execute(
        "calculateDiscount",
        { amount, kind: "percent", value },
        ctx,
      );
      const d = res.data as {
        formula: string;
        details: { discountValue: number; netAmount: number };
      };
      return {
        ok: true,
        conversationId: convId,
        reply: `قيمة الخصم (${value}%): ${formatMoney(d.details.discountValue)} — الصافي بعد الخصم: ${formatMoney(d.details.netAmount)}.`,
        source: "local",
        toolsUsed: ["calculateDiscount"],
        structured: {
          kind: "calculation",
          label: `خصم ${value}% على ${formatMoney(amount)}`,
          result: d.details.netAmount,
          formula: d.formula,
        },
      };
    }

    const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*(?:من|of)\s*(\d+(?:\.\d+)?)/i);
    if (pctMatch) {
      const percent = Number(pctMatch[1]);
      const amount = Number(pctMatch[2]);
      const res = await this.registry.execute("calculatePercentage", { amount, percent }, ctx);
      const d = res.data as { result: number; formula: string };
      return {
        ok: true,
        conversationId: convId,
        reply: `الناتج: ${d.result} (${d.formula}).`,
        source: "local",
        toolsUsed: ["calculatePercentage"],
        structured: {
          kind: "calculation",
          label: `${percent}% من ${amount}`,
          result: d.result,
          formula: d.formula,
        },
      };
    }

    const mathVal = parseSafeArithmetic(text);
    if (mathVal !== null) {
      return {
        ok: true,
        conversationId: convId,
        reply: `الناتج: ${mathVal}`,
        source: "local",
        toolsUsed: ["calculateTotal"],
        structured: {
          kind: "calculation",
          label: text,
          result: mathVal,
          formula: `${text} = ${mathVal}`,
        },
      };
    }

    // 13. Navigation intent
    const navMap: Array<[RegExp, string, string]> = [
      [/(?:افتح|روح|انتقل)\s*(?:لـ|الى|إلى)?\s*(?:نقطة البيع|الكاشير|pos)/i, "pos", "نقطة البيع"],
      [
        /(?:افتح|روح|انتقل)\s*(?:لـ|الى|إلى)?\s*(?:المنتجات|الأصناف|products)/i,
        "products",
        "المنتجات",
      ],
      [/(?:افتح|روح|انتقل)\s*(?:لـ|الى|إلى)?\s*(?:الفواتير|invoices)/i, "invoices", "الفواتير"],
      [/(?:افتح|روح|انتقل)\s*(?:لـ|الى|إلى)?\s*(?:العملاء|customers)/i, "customers", "العملاء"],
      [/(?:افتح|روح|انتقل)\s*(?:لـ|الى|إلى)?\s*(?:التقارير|reports)/i, "reports", "التقارير"],
    ];
    for (const [pattern, mod, label] of navMap) {
      if (pattern.test(text)) {
        await this.registry.execute("navigateToModule", { module: mod }, ctx);
        return {
          ok: true,
          conversationId: convId,
          reply: `تم الانتقال إلى شاشة ${label}.`,
          source: "local",
          toolsUsed: ["navigateToModule"],
        };
      }
    }

    // 14. Natural Fuzzy Customer Lookup (e.g. "العميل أحمد" / "حساب محمد" / "عليه كام أحمد")
    if (
      lower.includes("عميل") ||
      lower.includes("العميل") ||
      lower.includes("حساب") ||
      lower.includes("عليه كام")
    ) {
      const customerQuery = extractEntityKeyword(text, [
        "عميل",
        "العميل",
        "حساب",
        "عليه",
        "كام",
        "كم",
        "رصيد",
        "فواتير",
        "هات",
        "وريني",
        "بيانات",
      ]);
      if (customerQuery.length >= 2) {
        const custRes = await this.registry.execute(
          "searchCustomers",
          { query: customerQuery, limit: 5 },
          ctx,
        );
        const custItems =
          (
            custRes.data as {
              items?: Array<{ id: string; name: string; purchases_count: number; balance: number }>;
            }
          )?.items ?? [];
        if (custItems.length > 0) {
          const lines = custItems.map(
            (c) =>
              `- **${c.name}**: ${c.purchases_count} فاتورة | الآجل: ${formatMoney(c.balance)}`,
          );
          return {
            ok: true,
            conversationId: convId,
            reply: `نتائج العملاء لـ "${customerQuery}":\n${lines.join("\n")}`,
            source: "local",
            toolsUsed: ["searchCustomers"],
          };
        }
      }
    }

    // 15. Natural Fuzzy Product Lookup (e.g. "بكام القهوة؟", "سعر الشاي", "عندي كام قهوة", or direct product keyword)
    const productQuery = extractEntityKeyword(text, [
      "بكام",
      "بكـام",
      "سعر",
      "ثمن",
      "مخزون",
      "رصيد",
      "كمية",
      "عندي",
      "كام",
      "كم",
      "هل",
      "يوجد",
      "متاح",
      "منتج",
      "المنتج",
      "صنف",
      "تفاصيل",
      "ابحث",
      "عن",
      "هات",
      "وريني",
      "من",
      "في",
      "ال",
    ]);
    if (productQuery.length >= 2) {
      const prodRes = await this.registry.execute(
        "searchProducts",
        { query: productQuery, limit: 6 },
        ctx,
      );
      const items =
        (
          prodRes.data as {
            items?: Array<{ id: string; name: string; price: number; stock: number; unit: string }>;
          }
        )?.items ?? [];
      if (items.length > 0) {
        const first = items[0];
        this.conversations.setFollowUp(convId, { lastProductIds: items.map((i) => i.id) });
        return {
          ok: true,
          conversationId: convId,
          reply:
            items.length === 1 && first
              ? `**${first.name}** — السعر: ${formatMoney(first.price)} | المتاح: ${first.stock} ${first.unit}`
              : `وجدت ${items.length} أصناف مطابقة لـ "${productQuery}":\n` +
                items
                  .map((p) => `- ${p.name}: ${formatMoney(p.price)} (${p.stock} ${p.unit})`)
                  .join("\n"),
          source: "local",
          toolsUsed: ["searchProducts"],
          structured: { kind: "products", title: `نتائج "${productQuery}"`, items },
        };
      }
    }

    return null;
  }
}
