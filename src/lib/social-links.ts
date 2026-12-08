import { isDesktopApp } from "@/lib/desktop-bridge";

export type SocialPlatformId = "whatsapp" | "telegram" | "facebook" | "instagram";

export interface SocialPlatformDef {
  id: SocialPlatformId;
  label: string;
  favorite: boolean;
  appUrl: string;
  webUrl: string;
  colorClass: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformDef[] = [
  {
    id: "whatsapp",
    label: "واتساب (WhatsApp)",
    favorite: true,
    appUrl: "whatsapp://",
    webUrl: "https://web.whatsapp.com/",
    colorClass: "text-emerald-600 dark:text-emerald-400",
  },
  {
    id: "telegram",
    label: "تليجرام (Telegram)",
    favorite: true,
    appUrl: "tg://",
    webUrl: "https://web.telegram.org/",
    colorClass: "text-sky-600 dark:text-sky-400",
  },
  {
    id: "facebook",
    label: "فيسبوك (Facebook)",
    favorite: false,
    appUrl: "fb://",
    webUrl: "https://www.facebook.com/",
    colorClass: "text-blue-600 dark:text-blue-400",
  },
  {
    id: "instagram",
    label: "إنستجرام (Instagram)",
    favorite: false,
    appUrl: "instagram://",
    webUrl: "https://www.instagram.com/",
    colorClass: "text-pink-600 dark:text-pink-400",
  },
];

export function openSocialPlatform(id: SocialPlatformId, customWebUrl?: string) {
  const def = SOCIAL_PLATFORMS.find((p) => p.id === id);
  if (!def || typeof window === "undefined") return;
  const webUrl = customWebUrl ?? def.webUrl;
  const appUrl = customWebUrl ? customWebUrl : def.appUrl;

  if (isDesktopApp() && window.livDesktop?.openExternal) {
    void window.livDesktop.openExternal(appUrl, webUrl);
    return;
  }

  window.open(webUrl, "_blank", "noopener,noreferrer");
}

export function detectSocialPlatformFromText(text: string): SocialPlatformDef | null {
  const lower = text.toLowerCase();
  if (lower.includes("واتساب") || lower.includes("واتس") || lower.includes("whatsapp")) {
    return SOCIAL_PLATFORMS.find((p) => p.id === "whatsapp") ?? null;
  }
  if (lower.includes("تليجرام") || lower.includes("تيليجرام") || lower.includes("telegram")) {
    return SOCIAL_PLATFORMS.find((p) => p.id === "telegram") ?? null;
  }
  if (lower.includes("فيسبوك") || lower.includes("فيس بوك") || lower.includes("facebook")) {
    return SOCIAL_PLATFORMS.find((p) => p.id === "facebook") ?? null;
  }
  if (
    lower.includes("انستجرام") ||
    lower.includes("إنستجرام") ||
    lower.includes("انستا") ||
    lower.includes("instagram")
  ) {
    return SOCIAL_PLATFORMS.find((p) => p.id === "instagram") ?? null;
  }
  return null;
}
