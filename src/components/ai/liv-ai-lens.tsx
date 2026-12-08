import { BookOpen, Eye, EyeOff, ScanSearch, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLivAi } from "@/components/ai/liv-ai-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findClosestLivTarget } from "@/lib/ai/lens";
import {
  getLensSettings,
  LENS_ENTITY_LABELS,
  LENS_SETTINGS_EVENT,
  saveLensSettings,
  type LensHighlightColor,
  type LivLensSettings,
} from "@/lib/ai/lens-settings";
import type { AiLensTarget } from "@/lib/ai/types";

const HIGHLIGHT_STYLES: Record<LensHighlightColor, { box: string; badge: string }> = {
  orange: {
    box: "border-orange-500 bg-orange-500/10",
    badge: "bg-orange-500 text-white",
  },
  blue: {
    box: "border-blue-500 bg-blue-500/10",
    badge: "bg-blue-500 text-white",
  },
  emerald: {
    box: "border-emerald-500 bg-emerald-500/10",
    badge: "bg-emerald-500 text-white",
  },
};

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  target: AiLensTarget;
}

export function LivAiLens() {
  const {
    lensActive,
    setLensActive,
    toggleGuide,
    selectLensTarget,
    resolvedLensEntity,
    lensActions,
    executeLensAction,
  } = useLivAi();

  const [hovered, setHovered] = useState<HighlightRect | null>(null);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);
  const [lensSettings, setLensSettings] = useState<LivLensSettings>(() => getLensSettings());

  useEffect(() => {
    const sync = () => setLensSettings(getLensSettings());
    window.addEventListener(LENS_SETTINGS_EVENT, sync);
    return () => window.removeEventListener(LENS_SETTINGS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!lensActive) {
      setHovered(null);
      setPopupPos(null);
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el.closest("[data-liv-lens-ui]")) {
        return;
      }
      const host = el.closest("[data-liv-entity]");
      const target = findClosestLivTarget(el);
      if (!host || !target) {
        setHovered(null);
        return;
      }
      const rect = host.getBoundingClientRect();
      setHovered({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        target,
      });
    };

    const handleClick = (e: MouseEvent) => {
      const el = e.target as Element | null;
      if (!el || el.closest("[data-liv-lens-ui]")) return;
      const target = findClosestLivTarget(el);
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();

      selectLensTarget(target);
      const host = el.closest("[data-liv-entity]");
      const rect = host?.getBoundingClientRect();
      if (rect) {
        setPopupPos({
          top: Math.min(rect.bottom + 8, window.innerHeight - 240),
          left: Math.max(16, Math.min(rect.left, window.innerWidth - 320)),
        });
      }
    };

    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("click", handleClick, true);
    };
  }, [lensActive, selectLensTarget]);

  if (!lensActive) return null;

  return (
    <>
      <div
        dir="rtl"
        data-liv-lens-ui="true"
        className="fixed top-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-primary/30 bg-card/95 px-4 py-1.5 text-xs shadow-lg backdrop-blur"
      >
        <ScanSearch className="size-4 text-primary" />
        <span className="font-medium">
          عدسة LIV الذكية: مرّر واضغط على أي منتج أو فاتورة أو عميل أو مؤشر
        </span>
        <Button
          type="button"
          size="sm"
          variant={lensSettings.privacyHideCost ? "secondary" : "ghost"}
          className="h-6 px-2 text-[11px]"
          title="إخفاء التكلفة والهامش أثناء وجود عملاء"
          onClick={() => {
            const next = saveLensSettings({
              ...lensSettings,
              privacyHideCost: !lensSettings.privacyHideCost,
            });
            setLensSettings(next);
          }}
        >
          {lensSettings.privacyHideCost ? (
            <>
              <EyeOff className="ml-1 size-3" />
              الخصوصية مفعلة
            </>
          ) : (
            <>
              <Eye className="ml-1 size-3" />
              إخفاء التكلفة
            </>
          )}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-[11px]"
          title="تبديل إلى وضع الكتاب المرجعي التفاعلي"
          onClick={() => {
            setLensActive(false);
            selectLensTarget(null);
            toggleGuide();
          }}
        >
          <BookOpen className="ml-1 size-3 text-amber-500" />
          نظام التعليم
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={() => {
            setLensActive(false);
            selectLensTarget(null);
          }}
        >
          <X className="ml-1 size-3.5" />
          إغلاق
        </Button>
      </div>

      {hovered ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed z-40 rounded-lg border-2 transition-all duration-75 ${HIGHLIGHT_STYLES[lensSettings.highlightColor].box}`}
          style={{
            top: hovered.top,
            left: hovered.left,
            width: hovered.width,
            height: hovered.height,
          }}
        >
          <span
            className={`absolute -top-6 right-0 rounded px-1.5 py-0.5 text-[10px] font-semibold shadow ${HIGHLIGHT_STYLES[lensSettings.highlightColor].badge}`}
          >
            {LENS_ENTITY_LABELS[hovered.target.type] ?? hovered.target.type}
          </span>
        </div>
      ) : null}

      {resolvedLensEntity && popupPos ? (
        <div
          dir="rtl"
          data-liv-lens-ui="true"
          className="fixed z-50 w-72 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-2xl"
          style={{ top: popupPos.top, left: popupPos.left }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <Badge variant="outline" className="mb-1 text-[10px]">
                {LENS_ENTITY_LABELS[resolvedLensEntity.target.type] ??
                  resolvedLensEntity.target.type}
              </Badge>
              <h4 className="text-sm font-bold">{resolvedLensEntity.title}</h4>
              {resolvedLensEntity.subtitle ? (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {resolvedLensEntity.subtitle}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-6"
              onClick={() => selectLensTarget(null)}
            >
              <X className="size-3.5" />
            </Button>
          </div>

          {lensActions.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {lensActions.map((action) => (
                <Button
                  key={action.id}
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 text-[11px]"
                  onClick={() => void executeLensAction(action)}
                >
                  <Sparkles className="ml-1 size-3 text-primary" />
                  {action.label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
