import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { getStoredMockUser } from "@/lib/mock-auth";
import { getAllMockSales, getMockExpenses, getMockProducts } from "@/lib/mock-data";
import { PAYMENT_LABELS, PAYMENT_METHODS, round2, type PaymentMethod } from "@/lib/pos";
import { getProductDiscountLogs } from "@/lib/product-discounts";
import { localDay, type DateRange } from "@/lib/sales-data";

export type ReportPeriod = "today" | "7d" | "30d" | "month" | "custom";

export interface DailyPoint {
  date: string;
  label: string;
  sales: number;
  profit: number;
  count: number;
}

export interface PaymentBreakdownRow {
  method: PaymentMethod;
  label: string;
  amount: number;
  profit: number;
  count: number;
  percent: number;
}

export interface TopProductRow {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface CashierPerformanceRow {
  cashierId: string;
  cashierName: string;
  invoiceCount: number;
  totalSales: number;
}

export interface RecentInvoiceRow {
  id: string;
  invoice_no: number;
  created_at: string;
  payment_method: PaymentMethod;
  total: number;
  cashier_name: string;
}

export interface FinancialReportData {
  grossSales: number;
  discounts: number;
  productDiscounts: number;
  refunds: number;
  netSales: number;
  estimatedCost: number;
  netProfit: number;
  profitMargin: number;
  invoiceCount: number;
  averageOrderValue: number;
  paymentBreakdown: PaymentBreakdownRow[];
  dailySeries: DailyPoint[];
  topProducts: TopProductRow[];
  cashierPerformance: CashierPerformanceRow[];
  recentInvoices: RecentInvoiceRow[];
}

const INSTALL_DAY_KEY = "liv:app-install-day";

/** Returns the local YYYY-MM-DD day when the app was first opened (persisted locally). */
export function getAppInstallDay(): string {
  const today = localDay(new Date());
  if (typeof window === "undefined") return today;
  const saved = localStorage.getItem(INSTALL_DAY_KEY);
  if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  localStorage.setItem(INSTALL_DAY_KEY, today);
  return today;
}

export function getPeriodRange(period: Exclude<ReportPeriod, "custom">): DateRange {
  const now = new Date();
  const to = localDay(now);
  const fromDate = new Date(now);

  if (period === "today") {
    return { from: to, to };
  }
  if (period === "7d") {
    fromDate.setDate(fromDate.getDate() - 6);
  } else if (period === "30d") {
    fromDate.setDate(fromDate.getDate() - 29);
  } else {
    fromDate.setDate(1);
  }
  return { from: localDay(fromDate), to };
}

function parseIsoDay(isoDay: string): [number, number, number] {
  const parts = isoDay.split("-").map(Number);
  return [parts[0] || 2026, parts[1] || 1, parts[2] || 1];
}

function enumerateDays(from: string, to: string): string[] {
  const installDay = getAppInstallDay();
  const effectiveFrom = from < installDay ? installDay : from;
  if (effectiveFrom > to) return [to];
  const days: string[] = [];
  const [fy, fm, fd] = parseIsoDay(effectiveFrom);
  const [ty, tm, td] = parseIsoDay(to);
  const cur = new Date(fy, fm - 1, fd);
  const end = new Date(ty, tm - 1, td);
  let guard = 0;
  while (cur <= end && guard < 366) {
    days.push(localDay(cur));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return days;
}

function shortDayLabel(isoDay: string): string {
  const [y, m, d] = parseIsoDay(isoDay);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
}

function dayStartIso(day: string, offsetDays = 0): string {
  const [y, m, d] = parseIsoDay(day);
  return new Date(y, m - 1, d + offsetDays).toISOString();
}

export const financialReportQuery = (range: DateRange) =>
  queryOptions({
    queryKey: ["financial-report", range.from, range.to],
    queryFn: async (): Promise<FinancialReportData> => {
      const mockUser = getStoredMockUser();
      const daysList = enumerateDays(range.from, range.to);
      const fromIso = dayStartIso(range.from);
      const toIso = dayStartIso(range.to, 1);

      if (mockUser) {
        const allSales = getAllMockSales().filter(
          (s) => s.created_at >= fromIso && s.created_at < toIso,
        );
        const products = getMockProducts();
        // Estimate average margin from catalog (e.g., ~20% if no line items in mock shift sales)
        const avgMarginRatio = products.length
          ? products.reduce(
              (acc, p) => acc + (p.price > 0 ? (p.price - p.cost) / p.price : 0.2),
              0,
            ) / products.length
          : 0.2;

        const grossSales = round2(allSales.reduce((acc, s) => acc + Number(s.total), 0));
        const netSales = grossSales;
        const grossProfit = round2(netSales * avgMarginRatio);
        const periodExpenses = round2(
          getMockExpenses()
            .filter((e) => e.kind === "expense" && e.created_at >= fromIso && e.created_at < toIso)
            .reduce((acc, e) => acc + Number(e.amount), 0),
        );
        const netProfit = round2(grossProfit - periodExpenses);
        const estimatedCost = round2(netSales - grossProfit);
        const profitMargin = netSales > 0 ? round2((netProfit / netSales) * 100) : 0;
        const invoiceCount = allSales.length;
        const averageOrderValue = invoiceCount > 0 ? round2(netSales / invoiceCount) : 0;

        // Payment breakdown
        const paymentBreakdown: PaymentBreakdownRow[] = PAYMENT_METHODS.map((m) => {
          const matching = allSales.filter((s) => s.payment_method === m);
          const amount = round2(matching.reduce((acc, s) => acc + Number(s.total), 0));
          return {
            method: m,
            label: PAYMENT_LABELS[m],
            amount,
            profit: round2(amount * avgMarginRatio),
            count: matching.length,
            percent: netSales > 0 ? round2((amount / netSales) * 100) : 0,
          };
        });

        // Daily series
        const byDay = new Map<string, { sales: number; count: number }>();
        for (const s of allSales) {
          const day = localDay(new Date(s.created_at));
          const prev = byDay.get(day) ?? { sales: 0, count: 0 };
          byDay.set(day, { sales: round2(prev.sales + Number(s.total)), count: prev.count + 1 });
        }
        const dailySeries: DailyPoint[] = daysList.map((day) => {
          const row = byDay.get(day) ?? { sales: 0, count: 0 };
          return {
            date: day,
            label: shortDayLabel(day),
            sales: row.sales,
            profit: round2(row.sales * avgMarginRatio),
            count: row.count,
          };
        });

        // Cashier performance
        const cashierPerformance: CashierPerformanceRow[] =
          invoiceCount > 0
            ? [
                {
                  cashierId: mockUser.id,
                  cashierName: mockUser.fullName,
                  invoiceCount,
                  totalSales: netSales,
                },
              ]
            : [];

        // Top products (in mock mode, show active catalog insights if sales exist or top stocked products)
        const topProducts: TopProductRow[] = products
          .slice(0, 8)
          .map((p, idx) => {
            const estQty =
              invoiceCount > 0 ? Math.max(1, Math.round((invoiceCount * (8 - idx)) / 3)) : 0;
            const revenue = round2(estQty * p.price);
            const cost = round2(estQty * p.cost);
            return {
              productId: p.id,
              name: p.name,
              quantity: estQty,
              revenue,
              cost,
              profit: round2(revenue - cost),
            };
          })
          .filter((r) => r.quantity > 0);

        const recentInvoices: RecentInvoiceRow[] = [...allSales]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 6)
          .map((s) => ({
            id: s.id,
            invoice_no: s.invoice_no,
            created_at: s.created_at,
            payment_method: s.payment_method,
            total: Number(s.total),
            cashier_name: mockUser.fullName,
          }));

        const productDiscounts = round2(
          getProductDiscountLogs()
            .filter((l) => l.created_at >= fromIso && l.created_at < toIso)
            .reduce((acc, l) => acc + l.discountAmount, 0),
        );

        return {
          grossSales: round2(grossSales + productDiscounts),
          discounts: 0,
          productDiscounts,
          refunds: 0,
          netSales,
          estimatedCost,
          netProfit,
          profitMargin,
          invoiceCount,
          averageOrderValue,
          paymentBreakdown,
          dailySeries,
          topProducts,
          cashierPerformance,
          recentInvoices,
        };
      }

      // Live Supabase data
      const [salesRes, returnsRes, productsRes, profilesRes] = await Promise.all([
        supabase
          .from("sales")
          .select("id,invoice_no,created_at,payment_method,subtotal,discount,total,cashier_id")
          .gte("created_at", fromIso)
          .lt("created_at", toIso)
          .order("created_at", { ascending: false }),
        supabase
          .from("sale_returns")
          .select("total,created_at")
          .gte("created_at", fromIso)
          .lt("created_at", toIso),
        supabase.from("products").select("id,cost,price"),
        supabase.from("profiles").select("id,full_name"),
      ]);

      if (salesRes.error) throw salesRes.error;
      if (returnsRes.error) throw returnsRes.error;
      if (productsRes.error) throw productsRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const sales = salesRes.data ?? [];
      const returns = returnsRes.data ?? [];
      const costByProduct = new Map<string, number>(
        (productsRes.data ?? []).map((p) => [p.id, Number(p.cost ?? 0)]),
      );
      const nameByProfile = new Map<string, string>(
        (profilesRes.data ?? []).map((p) => [p.id, p.full_name]),
      );

      // Fetch sale items for the matched sales
      const saleIds = sales.map((s) => s.id);
      let saleItems: {
        sale_id: string;
        product_id: string | null;
        product_name: string;
        quantity: number;
        line_total: number;
      }[] = [];

      if (saleIds.length > 0) {
        const itemsRes = await supabase
          .from("sale_items")
          .select("sale_id,product_id,product_name,quantity,line_total")
          .in("sale_id", saleIds.slice(0, 500));
        if (itemsRes.error) throw itemsRes.error;
        saleItems = (itemsRes.data ?? []).map((i) => ({
          sale_id: i.sale_id,
          product_id: i.product_id,
          product_name: i.product_name,
          quantity: Number(i.quantity),
          line_total: Number(i.line_total),
        }));
      }

      const grossSales = round2(sales.reduce((acc, s) => acc + Number(s.subtotal), 0));
      const discounts = round2(sales.reduce((acc, s) => acc + Number(s.discount), 0));
      const refunds = round2(returns.reduce((acc, r) => acc + Number(r.total), 0));
      const totalCollected = round2(sales.reduce((acc, s) => acc + Number(s.total), 0));
      const netSales = round2(Math.max(0, totalCollected - refunds));

      // Compute COGS from sale items
      let totalCost = 0;
      const costBySale = new Map<string, number>();
      const productAgg = new Map<string, TopProductRow>();

      for (const item of saleItems) {
        const unitCost = item.product_id ? (costByProduct.get(item.product_id) ?? 0) : 0;
        const itemCost = round2(unitCost * item.quantity);
        totalCost += itemCost;
        costBySale.set(item.sale_id, round2((costBySale.get(item.sale_id) ?? 0) + itemCost));

        const key = item.product_id ?? item.product_name;
        const prev = productAgg.get(key) ?? {
          productId: key,
          name: item.product_name,
          quantity: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        const revenue = round2(prev.revenue + item.line_total);
        const cost = round2(prev.cost + itemCost);
        productAgg.set(key, {
          ...prev,
          quantity: round2(prev.quantity + item.quantity),
          revenue,
          cost,
          profit: round2(revenue - cost),
        });
      }

      const estimatedCost = round2(totalCost);
      const netProfit = round2(netSales - estimatedCost);
      const profitMargin = netSales > 0 ? round2((netProfit / netSales) * 100) : 0;
      const invoiceCount = sales.length;
      const averageOrderValue = invoiceCount > 0 ? round2(totalCollected / invoiceCount) : 0;

      // Payment breakdown
      const paymentBreakdown: PaymentBreakdownRow[] = PAYMENT_METHODS.map((m) => {
        const matching = sales.filter((s) => s.payment_method === m);
        const amount = round2(matching.reduce((acc, s) => acc + Number(s.total), 0));
        const methodCost = round2(
          matching.reduce((acc, s) => acc + (costBySale.get(s.id) ?? 0), 0),
        );
        return {
          method: m,
          label: PAYMENT_LABELS[m],
          amount,
          profit: round2(amount - methodCost),
          count: matching.length,
          percent: totalCollected > 0 ? round2((amount / totalCollected) * 100) : 0,
        };
      });

      // Daily series
      const dayAgg = new Map<string, { sales: number; cost: number; count: number }>();
      for (const s of sales) {
        const day = localDay(new Date(s.created_at));
        const prev = dayAgg.get(day) ?? { sales: 0, cost: 0, count: 0 };
        dayAgg.set(day, {
          sales: round2(prev.sales + Number(s.total)),
          cost: round2(prev.cost + (costBySale.get(s.id) ?? 0)),
          count: prev.count + 1,
        });
      }
      const dailySeries: DailyPoint[] = daysList.map((day) => {
        const row = dayAgg.get(day) ?? { sales: 0, cost: 0, count: 0 };
        return {
          date: day,
          label: shortDayLabel(day),
          sales: row.sales,
          profit: round2(row.sales - row.cost),
          count: row.count,
        };
      });

      // Top products
      const topProducts = Array.from(productAgg.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      // Cashier performance
      const cashierMap = new Map<string, CashierPerformanceRow>();
      for (const s of sales) {
        const prev = cashierMap.get(s.cashier_id) ?? {
          cashierId: s.cashier_id,
          cashierName: nameByProfile.get(s.cashier_id) ?? "كاشير",
          invoiceCount: 0,
          totalSales: 0,
        };
        cashierMap.set(s.cashier_id, {
          ...prev,
          invoiceCount: prev.invoiceCount + 1,
          totalSales: round2(prev.totalSales + Number(s.total)),
        });
      }
      const cashierPerformance = Array.from(cashierMap.values()).sort(
        (a, b) => b.totalSales - a.totalSales,
      );

      const recentInvoices: RecentInvoiceRow[] = sales.slice(0, 6).map((s) => ({
        id: s.id,
        invoice_no: s.invoice_no,
        created_at: s.created_at,
        payment_method: s.payment_method as PaymentMethod,
        total: Number(s.total),
        cashier_name: nameByProfile.get(s.cashier_id) ?? "كاشير",
      }));

      const productDiscounts = round2(
        getProductDiscountLogs()
          .filter((l) => l.created_at >= fromIso && l.created_at < toIso)
          .reduce((acc, l) => acc + l.discountAmount, 0),
      );

      return {
        grossSales: round2(grossSales + productDiscounts),
        discounts,
        productDiscounts,
        refunds,
        netSales,
        estimatedCost,
        netProfit,
        profitMargin,
        invoiceCount,
        averageOrderValue,
        paymentBreakdown,
        dailySeries,
        topProducts,
        cashierPerformance,
        recentInvoices,
      };
    },
    staleTime: 2 * 60 * 1000,
  });

export function exportReportToCsv(data: FinancialReportData, range: DateRange): void {
  const rows: string[][] = [
    ["التقرير المالي الشامل", `من ${range.from} إلى ${range.to}`],
    [],
    ["المؤشر المالي", "القيمة"],
    ["إجمالي المبيعات قبل الخصم", String(data.grossSales)],
    ["إجمالي الخصومات", String(data.discounts)],
    ["إجمالي المرتجعات", String(data.refunds)],
    ["صافي المبيعات", String(data.netSales)],
    ["التكلفة التقديرية للبضاعة", String(data.estimatedCost)],
    ["صافي الربح التقديري", String(data.netProfit)],
    ["هامش الربح (%)", `${data.profitMargin}%`],
    ["عدد الفواتير", String(data.invoiceCount)],
    ["متوسط قيمة الفاتورة", String(data.averageOrderValue)],
    [],
    ["توزيع طرق الدفع", "عدد الفواتير", "الإجمالي", "النسبة %"],
    ...data.paymentBreakdown.map((p) => [
      p.label,
      String(p.count),
      String(p.amount),
      `${p.percent}%`,
    ]),
    [],
    ["أفضل المنتجات", "الكمية المباعة", "الإيراد", "التكلفة", "صافي الربح"],
    ...data.topProducts.map((p) => [
      p.name,
      String(p.quantity),
      String(p.revenue),
      String(p.cost),
      String(p.profit),
    ]),
  ];

  const csvContent =
    "\uFEFF" + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `التقرير-المالي-${range.from}-إلى-${range.to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
