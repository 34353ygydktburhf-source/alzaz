import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { getStoredMockUser } from "@/lib/mock-auth";
import { getMockCategories, getMockMovements, getMockProducts } from "@/lib/mock-data";

export interface Category {
  id: string;
  name: string;
}
export interface Product {
  id: string;
  name: string;
  barcode: string | null;
  category_id: string | null;
  price: number;
  cost: number;
  unit: string;
  min_stock: number;
  stock: number;
  is_active: boolean;
}
export interface Movement {
  id: string;
  product_id: string;
  movement_type: "in" | "out" | "adjust";
  quantity: number;
  reason: string;
  created_at: string;
}

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async (): Promise<Category[]> => {
    if (getStoredMockUser()) {
      return getMockCategories();
    }
    const { data, error } = await supabase.from("categories").select("id,name").order("name");
    if (error) throw error;
    return data;
  },
  staleTime: 5 * 60 * 1000,
});

export const productsQuery = queryOptions({
  queryKey: ["products"],
  queryFn: async (): Promise<Product[]> => {
    if (getStoredMockUser()) {
      return getMockProducts();
    }
    const { data, error } = await supabase
      .from("products")
      .select("id,name,barcode,category_id,price,cost,unit,min_stock,stock,is_active")
      .order("name");
    if (error) throw error;
    return data.map((p) => ({
      ...p,
      price: Number(p.price),
      cost: Number(p.cost),
      min_stock: Number(p.min_stock),
      stock: Number(p.stock),
    }));
  },
  staleTime: 5 * 60 * 1000,
});

export const movementsQuery = queryOptions({
  queryKey: ["inventory-movements"],
  queryFn: async (): Promise<Movement[]> => {
    if (getStoredMockUser()) {
      return getMockMovements();
    }
    const { data, error } = await supabase
      .from("inventory_movements")
      .select("id,product_id,movement_type,quantity,reason,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return data.map((m) => ({ ...m, quantity: Number(m.quantity) }));
  },
  staleTime: 5 * 60 * 1000,
});

export function canManageCatalog(roles: string[]) {
  return roles.includes("admin") || roles.includes("manager");
}

export function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  if (msg.includes("1016") || msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
    return "تعذر الاتصال بقاعدة البيانات السحابية (خطأ 1016 أو انقطاع الشبكة). يرجى التحقق من الاتصال أو استخدام الوضع التجريبي.";
  }
  if (msg.includes("duplicate key")) return "القيمة مستخدمة من قبل (الاسم أو الباركود)";
  if (msg.includes("row-level security")) return "ليست لديك صلاحية لهذا الإجراء";
  return msg;
}
