import { BookOpen, ChevronLeft, ChevronRight, HelpCircle, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useLivAi } from "@/components/ai/liv-ai-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getModuleGuide, resolveGuideForElement, type GuideItem } from "@/lib/ai/guide-knowledge";

interface GuidePin {
  key: string;
  top: number;
  left: number;
  rect: DOMRect;
  item: GuideItem;
}

export function LivAiGuide() {
  const { guideActive, setGuideActive, applicationContext, sendMessage, setOpen } = useLivAi();
  const [pins, setPins] = useState<GuidePin[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const scanElements = useCallback(() => {
    if (typeof document === "undefined" || !guideActive) {
      setPins([]);
      return;
    }

    const openDialogs = Array.from(document.querySelectorAll("[role='dialog']"));
    const topDialog = openDialogs[openDialogs.length - 1] ?? null;
    const root: ParentNode = topDialog ?? document;

    const candidates = Array.from(
      root.querySelectorAll("[data-liv-guide], button:not(:disabled), [role='tab']"),
    );

    const nextPins: GuidePin[] = [];
    const seenIds = new Set<string>();

    for (const el of candidates) {
      if (
        el.closest("[data-liv-guide-ui]") ||
        el.closest("[data-liv-lens-ui]") ||
        el.closest("[data-liv-orb]")
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (
        rect.width < 18 ||
        rect.height < 18 ||
        rect.bottom < 0 ||
        rect.top > window.innerHeight ||
        rect.right < 0 ||
        rect.left > window.innerWidth
      ) {
        continue;
      }

      const item = resolveGuideForElement(el, applicationContext.module);
      const dedupKey = `${item.id}-${Math.round(rect.top / 10)}-${Math.round(rect.left / 10)}`;
      if (seenIds.has(dedupKey)) continue;
      seenIds.add(dedupKey);

      nextPins.push({
        key: dedupKey,
        top: Math.max(8, rect.top - 7),
        left: Math.max(8, Math.min(rect.right - 10, window.innerWidth - 28)),
        rect,
        item,
      });

      if (nextPins.length >= 24) break;
    }

    setPins(nextPins);
  }, [applicationContext.module, guideActive]);

  useEffect(() => {
    if (!guideActive) {
      setPins([]);
      setSelectedIndex(null);
      return;
    }

    let rafId = 0;
    const scheduleScan = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(scanElements);
    };

    scheduleScan();
    window.addEventListener("scroll", scheduleScan, true);
    window.addEventListener("resize", scheduleScan);

    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, { childList: true, subtree: true, attributes: false });

    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || target.closest("[data-liv-guide-ui]") || target.closest("[data-liv-orb]"))
        return;
      const interactive = target.closest("[data-liv-guide], button, [role='tab'], a");
      if (!interactive) return;
      e.preventDefault();
      e.stopPropagation();

      const item = resolveGuideForElement(interactive, applicationContext.module);
      const rect = interactive.getBoundingClientRect();
      setPins((prev) => {
        const idx = prev.findIndex((p) => p.item.id === item.id);
        if (idx !== -1) {
          setSelectedIndex(idx);
          return prev;
        }
        const added: GuidePin = {
          key: `click-${item.id}-${Date.now()}`,
          top: Math.max(8, rect.top - 7),
          left: Math.max(8, Math.min(rect.right - 10, window.innerWidth - 28)),
          rect,
          item,
        };
        setSelectedIndex(prev.length);
        return [...prev, added];
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setGuideActive(false);
        setSelectedIndex(null);
      }
    };

    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleScan, true);
      window.removeEventListener("resize", scheduleScan);
      observer.disconnect();
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [applicationContext.module, guideActive, scanElements, setGuideActive]);

  if (!guideActive) return null;

  const modGuide = getModuleGuide(applicationContext.module);
  const selected = selectedIndex !== null ? (pins[selectedIndex] ?? null) : null;

  return (
    <>
      {/* Top Floating Guide Banner */}
      <div
        dir="rtl"
        data-liv-guide-ui="true"
        className="fixed top-16 left-1/2 z-[60] flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-2.5 rounded-full border border-amber-500/40 bg-card/95 px-4 py-1.5 text-xs shadow-lg backdrop-blur"
      >
        <BookOpen className="size-4 text-amber-500 shrink-0" />
        <span className="font-bold text-foreground">
          الوضع التعليمي ({modGuide.pageTitle}): اضغط على أي علامة{" "}
          <span className="text-amber-500">؟</span> لمعرفة وظيفة الزر وتأثيره
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-6 px-2.5 text-[11px] gap-1"
          onClick={() => {
            setGuideActive(false);
            setOpen(true);
            void sendMessage("دليل الصفحة");
          }}
        >
          <Sparkles className="size-3 text-primary" />
          <span>الكتاب المرجعي للصفحة</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          className="h-6 px-2.5 text-xs"
          onClick={() => setGuideActive(false)}
        >
          <X className="ml-1 size-3.5" />
          إنهاء التعليم (Esc)
        </Button>
      </div>

      {/* Floating ? Indicator Pins */}
      {pins.map((pin, idx) => {
        const isActive = selectedIndex === idx;
        return (
          <button
            key={pin.key}
            type="button"
            data-liv-guide-ui="true"
            onClick={() => setSelectedIndex(idx)}
            title={pin.item.title}
            style={{ top: pin.top, left: pin.left }}
            className={`fixed z-[60] flex size-5 items-center justify-center rounded-full text-[11px] font-black shadow-md transition-transform hover:scale-110 ${
              isActive
                ? "bg-primary text-primary-foreground ring-2 ring-primary/40 scale-115"
                : "bg-amber-500 text-white hover:bg-amber-600"
            }`}
          >
            ؟
          </button>
        );
      })}

      {/* Highlight Box + Detailed Reference Popover */}
      {selected ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[59] rounded-lg border-2 border-amber-500 bg-amber-500/10"
            style={{
              top: selected.rect.top - 2,
              left: selected.rect.left - 2,
              width: selected.rect.width + 4,
              height: selected.rect.height + 4,
            }}
          />
          <div
            dir="rtl"
            data-liv-guide-ui="true"
            className="fixed z-[65] w-80 max-w-[92vw] rounded-2xl border border-amber-500/35 bg-card p-4 text-card-foreground shadow-2xl"
            style={{
              top: Math.min(Math.max(72, selected.rect.bottom + 10), window.innerHeight - 280),
              left: Math.max(16, Math.min(selected.rect.left, window.innerWidth - 336)),
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <HelpCircle className="size-4 text-amber-500 shrink-0" />
                <Badge variant="outline" className="text-[10px]">
                  دليل المبتدئين
                </Badge>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-6"
                onClick={() => setSelectedIndex(null)}
              >
                <X className="size-3.5" />
              </Button>
            </div>

            <h4 className="mt-2 text-sm font-extrabold text-foreground">{selected.item.title}</h4>

            <div className="mt-2.5 space-y-2 text-xs leading-relaxed">
              <div>
                <p className="font-bold text-primary">ماذا يفعل؟</p>
                <p className="text-muted-foreground">{selected.item.whatItDoes}</p>
              </div>
              <div>
                <p className="font-bold text-foreground">التأثير على النظام:</p>
                <p className="text-muted-foreground">{selected.item.impact}</p>
              </div>
              {selected.item.tip && (
                <div className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                  <strong>نصيحة:</strong> {selected.item.tip}
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 gap-1">
              {pins.length > 1 ? (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      setSelectedIndex((selectedIndex! - 1 + pins.length) % pins.length)
                    }
                  >
                    <ChevronRight className="size-3.5 ml-1" />
                    السابق
                  </Button>
                  <span className="text-[11px] text-muted-foreground num">
                    {(selectedIndex ?? 0) + 1}/{pins.length}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => setSelectedIndex((selectedIndex! + 1) % pins.length)}
                  >
                    التالي
                    <ChevronLeft className="size-3.5 mr-1" />
                  </Button>
                </div>
              ) : (
                <span />
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
                onClick={() => setGuideActive(false)}
              >
                إنهاء التعليم
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
