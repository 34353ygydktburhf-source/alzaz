import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  Loader2,
  ScanSearch,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useLivAi } from "@/components/ai/liv-ai-context";
import { LivAiOrb } from "@/components/ai/liv-ai-orb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AiMessage, AiStructuredPayload } from "@/lib/ai/types";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const MiniChartCard = memo(function MiniChartCard({
  payload,
}: {
  payload: Extract<AiStructuredPayload, { kind: "chart" }>;
}) {
  const maxVal = Math.max(1, ...payload.points.map((p) => p.value));

  return (
    <div className="mt-2 rounded-xl border border-border/70 bg-background/90 p-2.5 text-[11px]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <BarChart3 className="size-3.5 text-primary" />
          <span>{payload.title}</span>
        </div>
        {payload.subtitle && (
          <span className="num text-[10px] font-semibold text-primary">{payload.subtitle}</span>
        )}
      </div>

      {/* Lightweight GPU-friendly bar visualization */}
      <div className="space-y-1.5">
        {payload.points.map((pt) => {
          const pct = Math.max(6, Math.round((pt.value / maxVal) * 100));
          return (
            <div key={pt.label} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-medium text-foreground">{pt.label}</span>
                <span className="num shrink-0 font-semibold text-muted-foreground">
                  {pt.formattedValue ?? pt.value}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-amber-500 to-orange-500 transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {payload.insights && payload.insights.length > 0 && (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2">
          {payload.insights.map((ins) => (
            <div key={ins.label} className="rounded-lg bg-muted/50 px-2 py-1">
              <span className="block text-[10px] text-muted-foreground">{ins.label}</span>
              <span className="num font-bold text-foreground">{ins.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

const CompactResultCard = memo(function CompactResultCard({
  payload,
}: {
  payload: AiStructuredPayload;
}) {
  if (payload.kind === "chart") {
    return <MiniChartCard payload={payload} />;
  }

  if (payload.kind === "products") {
    return (
      <div className="mt-2 space-y-1">
        {payload.items.slice(0, 6).map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/85 px-2.5 py-1.5 text-[11px]"
          >
            <span className="truncate font-medium text-foreground">{item.name}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="num font-bold text-foreground">{formatMoney(item.price)}</span>
              <Badge
                variant={item.stock > 0 ? "outline" : "destructive"}
                className="h-4 px-1 text-[10px]"
              >
                {item.stock} {item.unit}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (payload.kind === "invoice") {
    return (
      <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-border/60 bg-background/85 p-2.5 text-[11px]">
        <span>
          فاتورة: <strong className="num">#{payload.invoiceNo}</strong>
        </span>
        <span>
          الأصناف: <strong className="num">{payload.itemCount}</strong>
        </span>
        <span>
          الإجمالي: <strong className="num text-primary">{formatMoney(payload.total)}</strong>
        </span>
        <span>
          المدفوع: <strong className="num">{formatMoney(payload.paid)}</strong>
        </span>
      </div>
    );
  }

  if (payload.kind === "calculation") {
    return (
      <div className="mt-2 rounded-xl border border-primary/20 bg-primary/8 px-2.5 py-2 text-[11px]">
        <span className="font-semibold text-foreground">{payload.label}</span>
        <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground" dir="ltr">
          {payload.formula}
        </span>
      </div>
    );
  }

  if (payload.kind === "metrics") {
    return (
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {payload.metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-border/50 bg-background/85 px-2.5 py-1.5 text-[11px]"
          >
            <span className="block text-[10px] text-muted-foreground">{m.label}</span>
            <span className="num font-bold text-foreground">{m.value}</span>
          </div>
        ))}
      </div>
    );
  }

  return null;
});

const MessageBubble = memo(function MessageBubble({ msg }: { msg: AiMessage }) {
  const isUser = msg.role === "user";
  const isSystem = msg.role === "system";

  return (
    <div
      className={cn(
        "liv-msg-animate rounded-2xl px-3 py-2 text-xs leading-relaxed",
        isUser
          ? "mr-auto max-w-[82%] rounded-ee-sm bg-primary text-primary-foreground shadow-xs"
          : isSystem
            ? "border border-amber-500/30 bg-amber-500/10 text-foreground"
            : "ml-auto w-full rounded-es-sm border border-border/60 bg-muted/45 text-foreground",
      )}
    >
      <p className="whitespace-pre-line">{msg.content}</p>
      {msg.structured && <CompactResultCard payload={msg.structured} />}
    </div>
  );
});

const MiniChatComposer = memo(function MiniChatComposer({
  isLoading,
  lensActive,
  guideActive,
  hasMessages,
  onSend,
  onToggleLens,
  onToggleGuide,
  onClear,
  onClose,
  onListeningChange,
}: {
  isLoading: boolean;
  lensActive: boolean;
  guideActive: boolean;
  hasMessages: boolean;
  onSend: (text: string) => Promise<void>;
  onToggleLens: () => void;
  onToggleGuide: () => void;
  onClear: () => void;
  onClose: () => void;
  onListeningChange: (listening: boolean) => void;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isLoading) return;
    const text = draft;
    setDraft("");
    await onSend(text);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="liv-msg-animate flex items-center gap-1 rounded-2xl border border-border/90 bg-card px-2 py-1.5 shadow-xl transition-shadow focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15"
    >
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => onListeningChange(true)}
        onBlur={() => onListeningChange(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        placeholder="اسأل عن سعر، مبيعات، أرباح، أو احسب خصم..."
        className="h-8 min-w-0 flex-1 bg-transparent px-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:outline-none"
      />

      <Button
        type="button"
        size="icon"
        variant={lensActive ? "default" : "ghost"}
        className="size-7 shrink-0 rounded-xl text-muted-foreground hover:text-primary"
        title="حدد عنصراً من الشاشة (Alt + L)"
        onClick={onToggleLens}
      >
        <ScanSearch className="size-3.5" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant={guideActive ? "default" : "ghost"}
        className="size-7 shrink-0 rounded-xl text-muted-foreground hover:text-amber-500"
        title="الكتاب المرجعي وشرح أزرار الشاشة"
        onClick={onToggleGuide}
      >
        <BookOpen className="size-3.5" />
      </Button>

      {hasMessages && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7 shrink-0 rounded-xl text-muted-foreground hover:text-destructive"
          title="مسح المحادثة"
          onClick={onClear}
        >
          <Trash2 className="size-3.5" />
        </Button>
      )}

      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-7 shrink-0 rounded-xl text-muted-foreground"
        title="إغلاق"
        onClick={onClose}
      >
        <X className="size-3.5" />
      </Button>

      <Button
        type="submit"
        size="icon"
        className="size-8 shrink-0 rounded-xl shadow-xs"
        disabled={!draft.trim() || isLoading}
        title="إرسال"
      >
        {isLoading ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
      </Button>
    </form>
  );
});

export function LivAiDrawer() {
  const {
    open,
    setOpen,
    toggleOpen,
    lensActive,
    toggleLens,
    guideActive,
    toggleGuide,
    messages,
    isLoading,
    orbState,
    setListening,
    pendingConfirmation,
    contextualSuggestions,
    sendMessage,
    confirmPendingAction,
    cancelPendingAction,
    clearActiveConversation,
  } = useLivAi();

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isLoading, pendingConfirmation]);

  const handleClose = useCallback(() => setOpen(false), [setOpen]);
  const handlePickLens = useCallback(() => {
    setOpen(false);
    if (!lensActive) toggleLens();
  }, [lensActive, setOpen, toggleLens]);

  const handlePickGuide = useCallback(() => {
    setOpen(false);
    if (!guideActive) toggleGuide();
  }, [guideActive, setOpen, toggleGuide]);

  return (
    <>
      {/* Pure transparent floating particle orb — sole entry point */}
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={open ? "إغلاق LIV AI" : "فتح LIV AI"}
        title="LIV AI (Alt + A)"
        className="fixed bottom-4 ltr:right-4 rtl:left-4 z-50 cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none"
      >
        <LivAiOrb state={orbState} size={68} className="size-14 sm:size-[68px]" />
      </button>

      {/* Lightweight floating mini-chat directly above the orb */}
      {open && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="محادثة LIV AI المصغرة"
          className="fixed bottom-[86px] ltr:right-4 rtl:left-4 z-50 flex w-[min(370px,calc(100vw-2rem))] flex-col gap-2"
        >
          {(messages.length > 0 || isLoading || pendingConfirmation) && (
            <div
              ref={scrollRef}
              className="liv-msg-animate max-h-[340px] space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card p-3 shadow-xl"
            >
              {messages.slice(-8).map((msg) => (
                <MessageBubble key={msg.id} msg={msg} />
              ))}

              {isLoading && (
                <div className="liv-msg-animate flex items-center gap-2 px-1 py-0.5 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  <span>جاري التحليل...</span>
                </div>
              )}

              {pendingConfirmation && (
                <div className="liv-msg-animate space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-foreground">
                    <AlertTriangle className="size-3.5 text-amber-600" />
                    <span>{pendingConfirmation.description}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 gap-1 text-[11px]"
                      disabled={isLoading}
                      onClick={() => void confirmPendingAction()}
                    >
                      <Check className="size-3" />
                      تأكيد
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[11px]"
                      disabled={isLoading}
                      onClick={cancelPendingAction}
                    >
                      إلغاء
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {messages.length === 0 && !isLoading && contextualSuggestions.length > 0 && (
            <div className="liv-msg-animate flex flex-wrap justify-end gap-1.5">
              {contextualSuggestions.slice(0, 3).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void sendMessage(s.prompt)}
                  className="rounded-full border border-border/80 bg-card px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <MiniChatComposer
            isLoading={isLoading}
            lensActive={lensActive}
            guideActive={guideActive}
            hasMessages={messages.length > 0}
            onSend={sendMessage}
            onToggleLens={handlePickLens}
            onToggleGuide={handlePickGuide}
            onClear={clearActiveConversation}
            onClose={handleClose}
            onListeningChange={setListening}
          />
        </div>
      )}
    </>
  );
}
