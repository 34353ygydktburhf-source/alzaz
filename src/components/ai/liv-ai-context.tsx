import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCurrentStaff } from "@/hooks/use-current-staff";
import type { LivAiOrbState } from "@/components/ai/liv-ai-orb";
import { LivAiEngine, type LivAiPendingConfirmation } from "@/lib/ai/engine";
import { getLensActionsForTarget, resolveLensTarget } from "@/lib/ai/lens";
import {
  getPermittedAiCapabilities,
  isAiContextStale,
  recordAiAuditEntry,
  sanitizeContextForRole,
} from "@/lib/ai/permissions";
import { type AiContextualSuggestion, buildContextualSuggestions } from "@/lib/ai/suggestions";
import type { AiActionBridge } from "@/lib/ai/tool-registry";
import { openSocialPlatform } from "@/lib/social-links";
import type {
  AiApplicationContext,
  AiContextSlice,
  AiConversation,
  AiLensAction,
  AiLensResolvedEntity,
  AiLensTarget,
  AiMessage,
  AiMode,
  AiModuleId,
} from "@/lib/ai/types";

const ROUTE_TO_MODULE: Array<[string, AiModuleId, string]> = [
  ["/pos", "pos", "نقطة البيع"],
  ["/products", "products", "المنتجات"],
  ["/inventory", "inventory", "المخزون"],
  ["/invoices", "invoices", "الفواتير"],
  ["/returns", "returns", "المرتجعات"],
  ["/customers", "customers", "العملاء"],
  ["/suppliers", "suppliers", "الموردون"],
  ["/expenses", "expenses", "المصروفات"],
  ["/reports", "reports", "التقارير"],
  ["/employees", "employees", "الموظفون"],
  ["/settings", "settings", "الإعدادات"],
  ["/dashboard", "dashboard", "لوحة التحكم"],
];

function inferModuleFromRoute(pathname: string): { module: AiModuleId; pageTitle: string } {
  for (const [prefix, mod, title] of ROUTE_TO_MODULE) {
    if (pathname.startsWith(prefix)) {
      return { module: mod, pageTitle: title };
    }
  }
  return { module: "dashboard", pageTitle: "لوحة التحكم" };
}

interface LivAiContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  mode: AiMode;
  setMode: (mode: AiMode) => void;
  lensActive: boolean;
  setLensActive: (active: boolean) => void;
  toggleLens: () => void;
  guideActive: boolean;
  setGuideActive: (active: boolean) => void;
  toggleGuide: () => void;
  selectedLensTarget: AiLensTarget | null;
  resolvedLensEntity: AiLensResolvedEntity | null;
  lensActions: AiLensAction[];
  selectLensTarget: (target: AiLensTarget | null) => void;
  executeLensAction: (action: AiLensAction) => Promise<void>;
  applicationContext: AiApplicationContext;
  isContextStale: boolean;
  registerSlice: (slice: AiContextSlice | null) => void;
  registerPosHandlers: (handlers: Omit<AiActionBridge, "navigate"> | null) => void;
  conversations: AiConversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  messages: AiMessage[];
  isLoading: boolean;
  error: string | null;
  cloudAvailable: boolean;
  orbState: LivAiOrbState;
  setListening: (listening: boolean) => void;
  pendingConfirmation: LivAiPendingConfirmation | null;
  contextualSuggestions: AiContextualSuggestion[];
  sendMessage: (text: string) => Promise<void>;
  confirmPendingAction: () => Promise<void>;
  cancelPendingAction: () => void;
  createEmptyConversation: () => AiConversation;
  clearActiveConversation: () => void;
}

const LivAiContext = createContext<LivAiContextValue | null>(null);

export function LivAiProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: staff } = useCurrentStaff();

  const engine = useMemo(() => new LivAiEngine({ queryClient }), [queryClient]);
  const posHandlersRef = useRef<Omit<AiActionBridge, "navigate"> | null>(null);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AiMode>("live");
  const [lensActive, setLensActive] = useState(false);
  const [guideActive, setGuideActive] = useState(false);
  const [selectedLensTarget, setSelectedLensTarget] = useState<AiLensTarget | null>(null);
  const [activeSlice, setActiveSlice] = useState<AiContextSlice | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [cloudAvailable, setCloudAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setListening] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<LivAiPendingConfirmation | null>(
    null,
  );
  const respondingTimerRef = useRef<number | null>(null);

  const staffId = staff?.id ?? "";
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  useEffect(() => {
    if (!staffId) {
      setConversations([]);
      setActiveConversationId(null);
      return;
    }
    const stored = engine.conversations.list(staffId);
    setConversations(stored);
    setActiveConversationId((prev) =>
      prev && stored.some((c) => c.id === prev) ? prev : (stored[0]?.id ?? null),
    );
  }, [engine, staffId]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!isOnline) {
      setCloudAvailable(false);
      return;
    }
    void engine.providerManager.isAvailable().then((avail) => {
      if (active) setCloudAvailable(avail);
    });
    return () => {
      active = false;
    };
  }, [engine, isOnline]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "a" || e.key === "A" || e.key === "ش")) {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.altKey && (e.key === "l" || e.key === "L" || e.key === "م")) {
        e.preventDefault();
        setLensActive((prev) => {
          const next = !prev;
          if (next) setMode("lens");
          return next;
        });
      } else if (e.key === "Escape" && lensActive) {
        setLensActive(false);
        setSelectedLensTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lensActive]);

  const registerSlice = useCallback((slice: AiContextSlice | null) => {
    setActiveSlice((prev) => {
      if (!slice && !prev) return prev;
      if (slice && prev) {
        const { updatedAt: _a, ...restNew } = slice;
        const { updatedAt: _b, ...restPrev } = prev;
        if (JSON.stringify(restNew) === JSON.stringify(restPrev)) {
          return prev;
        }
      }
      return slice;
    });
  }, []);

  const registerPosHandlers = useCallback((handlers: Omit<AiActionBridge, "navigate"> | null) => {
    posHandlersRef.current = handlers;
  }, []);

  const roles = useMemo(() => staff?.roles ?? [], [staff?.roles]);
  const permittedCapabilities = useMemo(() => getPermittedAiCapabilities(roles), [roles]);
  const inferred = useMemo(() => inferModuleFromRoute(pathname), [pathname]);

  const applicationContext = useMemo<AiApplicationContext>(() => {
    const raw: AiApplicationContext = {
      route: pathname,
      module: activeSlice?.module ?? inferred.module,
      pageTitle: activeSlice?.pageTitle ?? inferred.pageTitle,
      staff: staff
        ? {
            id: staff.id,
            fullName: staff.fullName,
            primaryRole: roles[0] ?? null,
            roles,
            permittedCapabilities,
          }
        : null,
      activeSlice,
      isOnline,
      capturedAt: activeSlice?.updatedAt ?? Date.now(),
    };
    return sanitizeContextForRole(raw);
  }, [pathname, activeSlice, inferred, staff, roles, permittedCapabilities, isOnline]);

  const isContextStale = useMemo(
    () => isAiContextStale(applicationContext.capturedAt, 120_000),
    [applicationContext.capturedAt],
  );

  const selectLensTarget = useCallback(
    (target: AiLensTarget | null) => {
      setSelectedLensTarget(target);
      if (target && staff) {
        recordAiAuditEntry({
          staffId: staff.id,
          roles: staff.roles,
          toolName: `lens:${target.type}`,
          executionMode: "local",
          confirmed: true,
          status: "executed",
          summary: `فحص عنصر بالعدسة: ${target.type} (${target.id})`,
        });
      }
    },
    [staff],
  );

  const resolvedLensEntity = useMemo<AiLensResolvedEntity | null>(() => {
    if (!selectedLensTarget) return null;
    return resolveLensTarget(selectedLensTarget, queryClient, roles);
  }, [selectedLensTarget, queryClient, roles]);

  const lensActions = useMemo<AiLensAction[]>(() => {
    if (!selectedLensTarget) return [];
    return getLensActionsForTarget(selectedLensTarget.type, roles);
  }, [selectedLensTarget, roles]);

  const contextualSuggestions = useMemo(
    () => buildContextualSuggestions(applicationContext, resolvedLensEntity),
    [applicationContext, resolvedLensEntity],
  );

  const refreshConversations = useCallback(() => {
    if (!staffId) return;
    setConversations(engine.conversations.list(staffId));
  }, [engine, staffId]);

  const createEmptyConversation = useCallback((): AiConversation => {
    const conv = engine.conversations.create(staffId || "anonymous", `جلسة ${inferred.pageTitle}`);
    refreshConversations();
    setActiveConversationId(conv.id);
    setPendingConfirmation(null);
    setError(null);
    return conv;
  }, [engine, inferred.pageTitle, refreshConversations, staffId]);

  const clearActiveConversation = useCallback(() => {
    if (!staffId || !activeConversationId) return;
    engine.conversations.clear(staffId, activeConversationId);
    const nextList = engine.conversations.list(staffId);
    setConversations(nextList);
    setActiveConversationId(nextList[0]?.id ?? null);
    setPendingConfirmation(null);
    setError(null);
  }, [activeConversationId, engine, staffId]);

  const buildActionBridge = useCallback(
    (): AiActionBridge => ({
      navigate: (to: string) => {
        void navigate({ to });
      },
      openSocialPlatform: (platform) => {
        openSocialPlatform(platform);
      },
      ...posHandlersRef.current,
    }),
    [navigate],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;
      setIsLoading(true);
      setError(null);
      setPendingConfirmation(null);

      try {
        const res = await engine.processMessage({
          message: trimmed,
          appContext: applicationContext,
          ...(activeConversationId ? { conversationId: activeConversationId } : {}),
          mode,
          actionBridge: buildActionBridge(),
        });
        setActiveConversationId(res.conversationId);
        refreshConversations();
        if (res.pendingConfirmation) {
          setPendingConfirmation(res.pendingConfirmation);
        }
        if (!res.ok) {
          setError(res.reply);
        } else {
          setIsResponding(true);
          if (respondingTimerRef.current) window.clearTimeout(respondingTimerRef.current);
          respondingTimerRef.current = window.setTimeout(() => setIsResponding(false), 1400);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع في LIV AI.");
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeConversationId,
      applicationContext,
      buildActionBridge,
      engine,
      isLoading,
      mode,
      refreshConversations,
    ],
  );

  const confirmPendingAction = useCallback(async () => {
    if (!pendingConfirmation || !activeConversationId) return;
    setIsLoading(true);
    try {
      const outcome = await engine.confirmAction({
        pending: pendingConfirmation,
        appContext: applicationContext,
        conversationId: activeConversationId,
        actionBridge: buildActionBridge(),
      });
      setPendingConfirmation(null);
      refreshConversations();
      if (!outcome.ok) {
        setError(outcome.error ?? "تعذر تنفيذ العملية.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    activeConversationId,
    applicationContext,
    buildActionBridge,
    engine,
    pendingConfirmation,
    refreshConversations,
  ]);

  const cancelPendingAction = useCallback(() => {
    if (!pendingConfirmation) return;
    if (staffId && activeConversationId) {
      engine.conversations.appendMessage(staffId, activeConversationId, {
        role: "system",
        content: `تم إلغاء العملية: ${pendingConfirmation.description}`,
        mode: "live",
      });
      refreshConversations();
    }
    setPendingConfirmation(null);
  }, [activeConversationId, engine, pendingConfirmation, refreshConversations, staffId]);

  const executeLensAction = useCallback(
    async (action: AiLensAction) => {
      if (!selectedLensTarget || !resolvedLensEntity) return;
      setMode("lens");
      setOpen(true);
      setLensActive(false);

      const prompt = `lens:action:${action.id}:${selectedLensTarget.type}:${selectedLensTarget.id}`;
      await sendMessage(prompt);
    },
    [resolvedLensEntity, selectedLensTarget, sendMessage],
  );

  const messages = useMemo<AiMessage[]>(() => {
    if (!activeConversationId) return [];
    return conversations.find((c) => c.id === activeConversationId)?.messages ?? [];
  }, [activeConversationId, conversations]);

  const toggleOpen = useCallback(() => setOpen((prev) => !prev), []);
  const toggleLens = useCallback(() => {
    setLensActive((prev) => {
      const next = !prev;
      if (next) {
        setMode("lens");
        setGuideActive(false);
      } else {
        setSelectedLensTarget(null);
      }
      return next;
    });
  }, []);

  const toggleGuide = useCallback(() => {
    setGuideActive((prev) => {
      const next = !prev;
      if (next) {
        setLensActive(false);
        setSelectedLensTarget(null);
      }
      return next;
    });
  }, []);

  const orbState = useMemo<LivAiOrbState>(() => {
    if (isLoading) return "thinking";
    if (error || !applicationContext.isOnline) return "error";
    if (isResponding) return "responding";
    if (isListening || lensActive || guideActive) return "listening";
    return "idle";
  }, [
    applicationContext.isOnline,
    error,
    guideActive,
    isListening,
    isLoading,
    isResponding,
    lensActive,
  ]);

  const value = useMemo<LivAiContextValue>(
    () => ({
      open,
      setOpen,
      toggleOpen,
      mode,
      setMode,
      lensActive,
      setLensActive,
      toggleLens,
      guideActive,
      setGuideActive,
      toggleGuide,
      selectedLensTarget,
      resolvedLensEntity,
      lensActions,
      selectLensTarget,
      executeLensAction,
      applicationContext,
      isContextStale,
      registerSlice,
      registerPosHandlers,
      conversations,
      activeConversationId,
      setActiveConversationId,
      messages,
      isLoading,
      error,
      cloudAvailable,
      orbState,
      setListening,
      pendingConfirmation,
      contextualSuggestions,
      sendMessage,
      confirmPendingAction,
      cancelPendingAction,
      createEmptyConversation,
      clearActiveConversation,
    }),
    [
      open,
      toggleOpen,
      mode,
      lensActive,
      toggleLens,
      guideActive,
      toggleGuide,
      selectedLensTarget,
      resolvedLensEntity,
      lensActions,
      selectLensTarget,
      executeLensAction,
      applicationContext,
      isContextStale,
      registerSlice,
      registerPosHandlers,
      conversations,
      activeConversationId,
      messages,
      isLoading,
      error,
      cloudAvailable,
      orbState,
      setListening,
      pendingConfirmation,
      contextualSuggestions,
      sendMessage,
      confirmPendingAction,
      cancelPendingAction,
      createEmptyConversation,
      clearActiveConversation,
    ],
  );

  return <LivAiContext.Provider value={value}>{children}</LivAiContext.Provider>;
}

export function useLivAi(): LivAiContextValue {
  const ctx = useContext(LivAiContext);
  if (!ctx) {
    throw new Error("useLivAi must be used inside LivAiProvider");
  }
  return ctx;
}

/**
 * Registers the current screen's live semantic slice with LIV AI.
 * Safe to call with an inline object; updates only when semantic values change.
 */
export function useRegisterAiContext(slice: Omit<AiContextSlice, "updatedAt"> | null) {
  const { registerSlice } = useLivAi();
  const serialized = slice ? JSON.stringify(slice) : "";

  useEffect(() => {
    if (!serialized) {
      registerSlice(null);
      return;
    }
    const parsed = JSON.parse(serialized) as Omit<AiContextSlice, "updatedAt">;
    registerSlice({
      ...parsed,
      updatedAt: Date.now(),
    });
    return () => {
      registerSlice(null);
    };
  }, [serialized, registerSlice]);
}
