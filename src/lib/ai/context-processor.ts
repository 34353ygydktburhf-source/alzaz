import type { FollowUpReferenceState } from "@/lib/ai/conversations";
import { isAiContextStale, sanitizeContextForRole } from "@/lib/ai/permissions";
import type { AiApplicationContext } from "@/lib/ai/types";

export interface ProcessedContext {
  sanitized: AiApplicationContext;
  isStale: boolean;
  followUp: FollowUpReferenceState | null;
}

/**
 * Processes Phase 2 live application context + ephemeral conversation follow-up state.
 * Never overrides current database truth with stale conversation snapshots.
 */
export class ContextProcessor {
  process(
    rawContext: AiApplicationContext,
    followUp: FollowUpReferenceState | null,
    now = Date.now(),
  ): ProcessedContext {
    const sanitized = sanitizeContextForRole(rawContext);
    const isStale = isAiContextStale(sanitized.capturedAt, 120_000, now);
    return {
      sanitized,
      isStale,
      followUp,
    };
  }
}
