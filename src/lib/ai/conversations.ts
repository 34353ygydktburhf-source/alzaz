import { getStoredAiConversations, saveStoredAiConversations } from "@/lib/ai/registry";
import type { AiConversation, AiMessage, AiMode } from "@/lib/ai/types";

const MAX_MESSAGES_PER_CONVERSATION = 60;
const FOLLOWUP_TTL_MS = 15 * 60 * 1000;

export interface FollowUpReferenceState {
  lastProductIds?: string[];
  lastProductQuery?: { maxPrice?: number; minPrice?: number; query?: string };
  lastInvoiceNo?: number;
  lastCustomerId?: string;
  updatedAt: number;
}

/**
 * Manages persisted LIV AI conversations and ephemeral follow-up references
 * without storing sensitive raw financial dumps in history.
 */
export class ConversationService {
  private readonly followUps = new Map<string, FollowUpReferenceState>();

  list(staffId: string): AiConversation[] {
    return getStoredAiConversations(staffId);
  }

  get(staffId: string, conversationId: string): AiConversation | null {
    return this.list(staffId).find((c) => c.id === conversationId) ?? null;
  }

  create(staffId: string, title = "محادثة جديدة"): AiConversation {
    const conv: AiConversation = {
      id: `liv-conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      staffId,
      title,
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    const next = [conv, ...this.list(staffId)].slice(0, 30);
    saveStoredAiConversations(staffId, next);
    return conv;
  }

  appendMessage(
    staffId: string,
    conversationId: string,
    message: Omit<AiMessage, "id" | "createdAt">,
  ): AiConversation {
    const all = this.list(staffId);
    const existing = all.find((c) => c.id === conversationId) ?? this.create(staffId);

    const entry: AiMessage = {
      ...message,
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };

    const updated: AiConversation = {
      ...existing,
      messages: [...existing.messages, entry].slice(-MAX_MESSAGES_PER_CONVERSATION),
      updatedAt: entry.createdAt,
    };

    const others = all.filter((c) => c.id !== updated.id);
    saveStoredAiConversations(staffId, [updated, ...others]);
    return updated;
  }

  clear(staffId: string, conversationId: string): void {
    const remaining = this.list(staffId).filter((c) => c.id !== conversationId);
    saveStoredAiConversations(staffId, remaining);
    this.followUps.delete(conversationId);
  }

  setFollowUp(conversationId: string, state: Omit<FollowUpReferenceState, "updatedAt">): void {
    this.followUps.set(conversationId, { ...state, updatedAt: Date.now() });
  }

  getFollowUp(conversationId: string, now = Date.now()): FollowUpReferenceState | null {
    const state = this.followUps.get(conversationId);
    if (!state) return null;
    if (now - state.updatedAt > FOLLOWUP_TTL_MS) {
      this.followUps.delete(conversationId);
      return null;
    }
    return state;
  }

  buildRecentTurns(staffId: string, conversationId: string, maxTurns = 8) {
    const conv = this.get(staffId, conversationId);
    if (!conv) return [];
    return conv.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-maxTurns)
      .map((m) => ({ role: m.role, content: m.content }));
  }

  createErrorMessage(content: string, mode: AiMode = "chat"): Omit<AiMessage, "id" | "createdAt"> {
    return { role: "system", content, mode };
  }
}
