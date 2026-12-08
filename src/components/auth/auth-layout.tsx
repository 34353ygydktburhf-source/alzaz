import { BarChart3, Package, ScanBarcode, Store } from "lucide-react";
import type { ReactNode } from "react";

import { APP_NAME } from "@/lib/seo";

const POINTS = [
  { icon: ScanBarcode, text: "بيع سريع بالباركود واللمس" },
  { icon: Package, text: "مخزون ومنتجات منظمة" },
  { icon: BarChart3, text: "تقارير مبيعات وأرباح واضحة" },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="auth-panel relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary-foreground/15">
            <Store className="size-6" aria-hidden />
          </span>
          <span dir="ltr" className="text-title">
            {APP_NAME}
          </span>
        </div>
        <div className="max-w-md">
          <h2 className="text-[2.25rem] font-extrabold leading-tight text-primary-foreground">
            كل ما يحتاجه متجرك،
            <br />
            في شاشة واحدة.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li
                key={p.text}
                className="flex items-center gap-3 text-body text-primary-foreground/90"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary-foreground/12">
                  <p.icon className="size-[1.125rem]" aria-hidden />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-caption text-primary-foreground/70">نظام إدارة المتجر ونقطة البيع</p>
      </aside>
      <main className="flex items-center justify-center bg-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-[26rem]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store className="size-5" aria-hidden />
            </span>
            <span dir="ltr" className="text-title">
              {APP_NAME}
            </span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
