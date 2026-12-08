import type { AiModuleId } from "@/lib/ai/types";

export interface GuideItem {
  id: string;
  title: string;
  matchTexts: string[];
  whatItDoes: string;
  impact: string;
  tip?: string;
}

export interface ModuleGuide {
  module: AiModuleId;
  pageTitle: string;
  summary: string;
  items: GuideItem[];
}

/** Optional semantic attribute for exact Guide matching without affecting layout. */
export function livGuideProps(guideId: string) {
  return { "data-liv-guide": guideId } as const;
}

export const MODULE_GUIDES: Record<AiModuleId, ModuleGuide> = {
  pos: {
    module: "pos",
    pageTitle: "نقطة البيع (الكاشير)",
    summary:
      "الشاشة الرئيسية لتسجيل المبيعات السريعة، مسح الباركود، تطبيق الخصومات، وإصدار الإيصالات.",
    items: [
      {
        id: "pos-checkout",
        title: "إتمام عملية الدفع (F9)",
        matchTexts: ["إتمام عملية الدفع", "تأكيد البيع", "إتمام البيع"],
        whatItDoes:
          "يفتح نافذة اختيار طريقة الدفع (نقدي، بطاقة، فودافون كاش، إنستا باي، آجل) وإصدار الفاتورة.",
        impact:
          "يخصم الكميات المباعة من رصيد المعروض، ويسجل الفاتورة في المبيعات والدرج وتقارير الأرباح. إذا كان هناك نقص في المعروض يوجهك للتحويل من المخزن أو التوريد.",
        tip: "يمكنك الضغط على F9 مباشرة من لوحة المفاتيح لتسريع الدفع.",
      },
      {
        id: "pos-discount",
        title: "خصم على الفاتورة (F4)",
        matchTexts: ["خصم", "تعديل الخصم"],
        whatItDoes: "يسمح بتطبيق خصم بنسبة مئوية أو مبلغ ثابت على إجمالي الفاتورة الحالية.",
        impact:
          "يقلل الإجمالي المطلوب من العميل ويسجل قيمة الخصم في الفاتورة والتقارير، مع احترام سقف خصم الكاشير.",
        tip: "الاختصار السريع هو F4.",
      },
      {
        id: "pos-hold",
        title: "تأجيل / تعليق الفاتورة (F7)",
        matchTexts: ["تأجيل", "تعليق الفاتورة", "تأكيد التأجيل"],
        whatItDoes: "يحفظ السلة الحالية مؤقتاً في قائمة الفواتير المعلقة لتتمكن من خدمة عميل آخر.",
        impact:
          "لا يخصم من المخزون ولا يسجل مبيعات حتى يتم استئناف الفاتورة ودفعها. يمنع النظام إغلاق الوردية قبل حسم الفواتير المعلقة.",
        tip: "مفيد إذا نسي العميل محفظته أو كان هناك صنف ينتظر التوريد.",
      },
      {
        id: "pos-held-list",
        title: "الفواتير المعلقة",
        matchTexts: ["المعلقة", "الفواتير المؤجلة"],
        whatItDoes: "يعرض جميع الفواتير المؤجلة لاستئنافها أو حذفها.",
        impact: "استئناف الفاتورة يعيد أصنافها للسلة بالأسعار الحالية.",
      },
      {
        id: "pos-quick-item",
        title: "صنف سريع أو خدمة (F8)",
        matchTexts: ["صنف سريع", "خدمة"],
        whatItDoes: "يضيف منتجاً غير مسجل أو خدمة (مثل توصيل/صيانة) مباشرة للفاتورة الحالية.",
        impact: "يزيد قيمة الفاتورة دون التأثير على أرصدة المخزون المسجلة.",
      },
      {
        id: "pos-clear",
        title: "تفريغ السلة",
        matchTexts: ["تفريغ"],
        whatItDoes: "يمسح جميع الأصناف من الفاتورة الحالية بعد التأكيد.",
        impact: "يعيد السلة فارغة دون أي تأثير على المخزون أو المبيعات.",
      },
      {
        id: "pos-close-shift",
        title: "إغلاق الوردية",
        matchTexts: ["إغلاق الوردية"],
        whatItDoes: "يحسب النقدية المتوقعة في الدرج ويقارنها بالمبلغ الفعلي الذي تعده.",
        impact: "ينهي وردية الكاشير ويسجل أي زيادة أو عجز في سجل الورديات.",
      },
    ],
  },
  inventory: {
    module: "inventory",
    pageTitle: "إدارة المخزون والجرد",
    summary:
      "متابعة أرصدة المعروض في المحل والمخزن الخلفي، تسجيل حركات التوريد والصرف، وتنبيهات النواقص.",
    items: [
      {
        id: "inv-split",
        title: "توزيع العرض والمخزن",
        matchTexts: ["عرض / مخزن", "حفظ التوزيع", "تحويل للعرض"],
        whatItDoes:
          "يحدد الكمية المعروضة على الأرفف في المحل والكمية المحفوظة في المخزن، ويتيح التحويل بينهما.",
        impact:
          "البيع في الكاشير يخصم من المعروض أولاً؛ وإذا نفد المعروض يوجهك النظام للتحويل من المخزن.",
        tip: "حافظ دائماً على حد أدنى في العرض لتفادي توقف الكاشير أثناء الزحام.",
      },
      {
        id: "inv-adjust",
        title: "حركة / جرد المخزون",
        matchTexts: ["حركة / جرد", "تسجيل"],
        whatItDoes: "يسجل عملية توريد (إضافة)، صرف (خصم تالف/استخدام)، أو تسوية جرد فعلية.",
        impact: "يعدّل الرصيد الفعلي للمنتج ويوثق الحركة بالتاريخ والسبب في سجل الحركات.",
      },
      {
        id: "inv-alerts",
        title: "التنبيهات فقط",
        matchTexts: ["التنبيهات فقط"],
        whatItDoes: "يفلتر الجدول لعرض الأصناف النافدة أو التي وصلت لحد إعادة الطلب فقط.",
        impact: "يساعدك على تجهيز قائمة المشتريات المطلوبة بسرعة دون تغيير البيانات.",
      },
      {
        id: "inv-export",
        title: "تصدير الجرد / طباعة النواقص",
        matchTexts: ["تصدير الجرد", "طباعة"],
        whatItDoes: "يخرج نسخة Excel/CSV أو نسخة طباعة لجدول المخزون أو النواقص.",
        impact: "للقراءة والأرشفة والمراجعة الميدانية فقط.",
      },
    ],
  },
  products: {
    module: "products",
    pageTitle: "المنتجات والتسعير",
    summary:
      "إضافة الأصناف الجديدة، تعديل الأسعار والتكلفة، إدارة الباركود، وتفعيل أو إيقاف بيع المنتجات.",
    items: [
      {
        id: "prod-add",
        title: "إضافة منتج جديد",
        matchTexts: ["منتج جديد", "إضافة منتج"],
        whatItDoes:
          "يفتح نموذج تسجيل صنف جديد بالاسم، الباركود، سعر البيع، التكلفة، والرصيد الابتدائي.",
        impact: "يظهر المنتج فوراً في شاشة نقطة البيع وجدول المخزون.",
      },
      {
        id: "prod-category",
        title: "التصنيفات",
        matchTexts: ["تصنيف جديد", "التصنيفات"],
        whatItDoes: "ينظم المنتجات في مجموعات لتسهيل الفلترة في شاشة الكاشير.",
        impact: "يحدث أزرار التصنيفات في نقطة البيع وتقارير المبيعات.",
      },
    ],
  },
  invoices: {
    module: "invoices",
    pageTitle: "فواتير البيع",
    summary:
      "سجل جميع الفواتير الصادرة مع البحث برقم الفاتورة، طريقة الدفع، والتاريخ، وعرض التفاصيل وإعادة الطباعة.",
    items: [
      {
        id: "inv-details",
        title: "عرض تفاصيل الفاتورة",
        matchTexts: ["تفاصيل", "عرض"],
        whatItDoes: "يعرض بنود الفاتورة، الخصم، المدفوع، المتبقي، وأي مرتجعات تمت عليها.",
        impact: "للمراجعة وإعادة الطباعة فقط دون تعديل الفاتورة الأصلية.",
      },
    ],
  },
  returns: {
    module: "returns",
    pageTitle: "المرتجعات والاستبدال",
    summary: "استرجاع أصناف من فواتير سابقة وإعادة الكمية للمخزون ورد المبلغ للعميل.",
    items: [
      {
        id: "ret-create",
        title: "تسجيل مرتجع",
        matchTexts: ["تأكيد المرتجع", "إصدار مرتجع"],
        whatItDoes: "يسترد الأصناف المحددة من الفاتورة ويخصم قيمتها من المبيعات.",
        impact:
          "يزيد رصيد المخزون تلقائياً ويخصم المبلغ المسترد من نقدية الدرج إذا كان الاسترداد نقدياً.",
      },
    ],
  },
  customers: {
    module: "customers",
    pageTitle: "العملاء والآجل",
    summary: "إدارة قاعدة العملاء، متابعة سجل مشترياتهم، وتحصيل المبالغ الآجلة المستحقة عليهم.",
    items: [
      {
        id: "cust-collect",
        title: "تحصيل دفعة",
        matchTexts: ["تحصيل", "سداد"],
        whatItDoes: "يسجل دفعة سداد من العميل لخصمها من رصيده الآجل.",
        impact: "يخفض مديونية العميل ويزيد رصيد الدرج إذا تم التحصيل نقداً.",
      },
    ],
  },
  suppliers: {
    module: "suppliers",
    pageTitle: "الموردون والمشتريات",
    summary: "تسجيل الموردين، فواتير الشراء والتوريد الجديدة، وسداد مستحقات الموردين.",
    items: [
      {
        id: "sup-purchase",
        title: "فاتورة شراء / توريد",
        matchTexts: ["فاتورة شراء", "توريد جديد"],
        whatItDoes: "يسجل بضاعة واردة من المورد بأسعار الشراء.",
        impact: "يزيد أرصدة المنتجات في المخزون ويثبت المديونية أو المدفوع للمورد.",
      },
    ],
  },
  expenses: {
    module: "expenses",
    pageTitle: "المصروفات والصندوق",
    summary: "تسجيل المصروفات النثرية والتشغيلية (إيجار، كهرباء، رواتب) لمقارنتها بالأرباح.",
    items: [
      {
        id: "exp-add",
        title: "تسجيل مصروف",
        matchTexts: ["إضافة مصروف", "مصروف جديد"],
        whatItDoes: "يوثق بند مصروف وقيمته وتصنيفه.",
        impact: "يُخصم من صافي الربح التشغيلي في شاشة التقارير.",
      },
    ],
  },
  reports: {
    module: "reports",
    pageTitle: "التقارير المالية والأرباح",
    summary:
      "تحليل المبيعات، التكلفة، صافي الربح، أداء الكاشير، وتوزيع طرق الدفع خلال أي فترة زمنية.",
    items: [
      {
        id: "rep-period",
        title: "تحديد الفترة الزمنية",
        matchTexts: ["اليوم", "7 أيام", "30 يوم", "الشهر"],
        whatItDoes: "يغير نطاق البيانات المحسوبة في جميع الرسوم والجداول.",
        impact: "يعيد احتساب الإجماليات وصافي الأرباح للفترة المختارة.",
      },
    ],
  },
  employees: {
    module: "employees",
    pageTitle: "الموظفون والصلاحيات",
    summary: "إدارة حسابات الموظفين وتحديد الأدوار (مدير / مشرف / كاشير) ومصفوفة الصلاحيات.",
    items: [
      {
        id: "emp-roles",
        title: "تعديل الصلاحيات",
        matchTexts: ["حفظ الصلاحيات", "صلاحيات"],
        whatItDoes: "يحدد الشاشات والأزرار المسموح لكل دور وظيفي باستخدامها.",
        impact: "ينطبق فوراً على واجهة التطبيق ومساعد LIV AI أيضاً.",
      },
    ],
  },
  settings: {
    module: "settings",
    pageTitle: "الإعدادات العامة",
    summary:
      "إعداد بيانات المحل وبانر الفاتورة، سقف خصم الكاشير، النسخ الاحتياطي، وإعدادات عدسة LIV.",
    items: [
      {
        id: "set-lens",
        title: "إعدادات عدسة LIV والذكاء",
        matchTexts: ["عدسة LIV", "عمق التحليل", "وضع الخصوصية"],
        whatItDoes: "يتحكم في كيفية عمل العدسة، إخفاء التكلفة للخصوصية، ولون التحديد.",
        impact: "يغيّر سلوك المساعد الذكي والعدسة في كل شاشات النظام فوراً.",
      },
      {
        id: "set-backup",
        title: "النسخ الاحتياطي والاستعادة",
        matchTexts: ["تصدير نسخة احتياطية", "استيراد نسخة احتياطية"],
        whatItDoes: "يحفظ أو يستعيد إعدادات المتجر والصلاحيات في ملف JSON.",
        impact: "استيراد نسخة يستبدل الإعدادات المحلية الحالية بمحتوى الملف.",
      },
    ],
  },
  dashboard: {
    module: "dashboard",
    pageTitle: "لوحة التحكم الرئيسية",
    summary: "نظرة شاملة وفورية على مبيعات اليوم، صافي الربح، حالة المخزون، وآخر الفواتير.",
    items: [
      {
        id: "dash-kpis",
        title: "مؤشرات الأداء اليومية",
        matchTexts: ["مبيعات اليوم", "صافي ربح اليوم", "فواتير"],
        whatItDoes: "تعرض ملخصاً حياً لأداء المتجر اليومي مع روابط سريعة للتفاصيل.",
        impact: "تتحدث تلقائياً مع كل فاتورة بيع أو مرتجع جديدة.",
      },
    ],
  },
};

export function getModuleGuide(module: AiModuleId): ModuleGuide {
  return MODULE_GUIDES[module] ?? MODULE_GUIDES.dashboard;
}

/**
 * Resolves a clear, beginner-friendly explanation for any clicked UI element or open dialog item.
 */
export function resolveGuideForElement(el: Element, module: AiModuleId): GuideItem {
  const guideHost = el.closest("[data-liv-guide]");
  const guideId = guideHost?.getAttribute("data-liv-guide");
  const modGuide = getModuleGuide(module);

  if (guideId) {
    const exact = modGuide.items.find((i) => i.id === guideId);
    if (exact) return exact;
  }

  const targetEl = el.closest("button, a, [role='tab'], [role='menuitem'], [data-liv-guide]") ?? el;
  const rawLabel = (
    targetEl.getAttribute("aria-label") ||
    targetEl.getAttribute("title") ||
    targetEl.textContent ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim();

  const lower = rawLabel.toLowerCase();
  for (const mod of [modGuide, ...Object.values(MODULE_GUIDES)]) {
    const matched = mod.items.find((item) =>
      item.matchTexts.some((m) => lower.includes(m.toLowerCase())),
    );
    if (matched) return matched;
  }

  const inDialog = Boolean(targetEl.closest("[role='dialog']"));
  const cleanTitle = rawLabel.slice(0, 48) || "عنصر واجهة";

  return {
    id: `auto-${cleanTitle}`,
    title: cleanTitle,
    matchTexts: [],
    whatItDoes: inDialog
      ? `إجراء "${cleanTitle}" داخل النافذة المفتوحة حالياً لتنفيذ أو تأكيد الخطوة المعروضة.`
      : `زر أو أداة "${cleanTitle}" داخل شاشة ${modGuide.pageTitle}.`,
    impact: inDialog
      ? "يُنفذ التغيير المطلوب داخل النافذة الحالية أو يغلقها دون الإضرار ببياناتك إذا كان زر إلغاء."
      : "يساعدك على التنقل أو تنفيذ إجراء مباشر مرتبط بهذه الشاشة.",
    tip: "يمكنك إيقاف وضع الدليل في أي وقت للضغط على الأزرار وتنفيذها فعلياً.",
  };
}
