import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Package,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SwatchBook,
  Truck,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { hasRolePermission, type PermissionKey } from "@/lib/permissions";

export type AppRole = "admin" | "manager" | "cashier";

export interface NavItem {
  to:
    | "/dashboard"
    | "/pos"
    | "/products"
    | "/inventory"
    | "/invoices"
    | "/returns"
    | "/customers"
    | "/suppliers"
    | "/expenses"
    | "/reports"
    | "/employees"
    | "/roles"
    | "/settings"
    | "/design-system";
  label: string;
  icon: LucideIcon;
  /** Roles that see this item. Enforced in the permissions phase; used for menu visibility now. */
  roles: AppRole[];
  permission?: PermissionKey;
  shortcut?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const ALL: AppRole[] = ["admin", "manager", "cashier"];
const MANAGERS: AppRole[] = ["admin", "manager"];
const ADMINS: AppRole[] = ["admin"];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "الرئيسية",
    items: [
      { to: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard, roles: ALL },
      {
        to: "/pos",
        label: "نقطة البيع",
        icon: ShoppingCart,
        roles: ALL,
        permission: "pos",
        shortcut: "F2",
      },
    ],
  },
  {
    label: "المخزون",
    items: [
      {
        to: "/products",
        label: "المنتجات",
        icon: Package,
        roles: MANAGERS,
        permission: "manage_products",
      },
      {
        to: "/inventory",
        label: "المخزون",
        icon: Boxes,
        roles: MANAGERS,
        permission: "manage_inventory",
      },
    ],
  },
  {
    label: "المبيعات",
    items: [
      { to: "/invoices", label: "الفواتير", icon: Receipt, roles: ALL },
      { to: "/returns", label: "المرتجعات", icon: RotateCcw, roles: ALL, permission: "returns" },
      { to: "/customers", label: "العملاء", icon: Users, roles: ALL },
      {
        to: "/suppliers",
        label: "الموردون",
        icon: Truck,
        roles: MANAGERS,
        permission: "manage_suppliers",
      },
    ],
  },
  {
    label: "المالية",
    items: [
      {
        to: "/expenses",
        label: "المصروفات والصندوق",
        icon: Wallet,
        roles: MANAGERS,
        permission: "manage_expenses",
      },
      {
        to: "/reports",
        label: "التقارير المالية",
        icon: BarChart3,
        roles: MANAGERS,
        permission: "view_reports",
      },
    ],
  },
  {
    label: "الإدارة",
    items: [
      {
        to: "/employees",
        label: "الموظفون والصلاحيات",
        icon: ShieldCheck,
        roles: ADMINS,
        permission: "manage_employees",
      },
      {
        to: "/settings",
        label: "الإعدادات",
        icon: Settings,
        roles: ADMINS,
        permission: "manage_settings",
      },
    ],
  },
];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "مالك",
  manager: "مدير",
  cashier: "كاشير",
};

export function visibleNav(roles: AppRole[]): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) =>
      i.permission
        ? hasRolePermission(roles, i.permission)
        : i.roles.some((r) => roles.includes(r)),
    ),
  })).filter((g) => g.items.length > 0);
}

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_GROUPS.flatMap((g) => g.items).find(
    (i) => pathname === i.to || pathname.startsWith(`${i.to}/`),
  );
}

/** Checks whether the given staff roles are allowed to access a protected route path. */
export function canAccessPath(roles: AppRole[], pathname: string): boolean {
  if (roles.includes("admin")) return true;
  if (pathname === "/roles" || pathname.startsWith("/roles/")) {
    return hasRolePermission(roles, "manage_roles") || hasRolePermission(roles, "manage_employees");
  }
  if (pathname === "/design-system" || pathname.startsWith("/design-system/")) {
    return false;
  }
  const item = findNavItem(pathname);
  if (!item) return true;
  return item.permission
    ? hasRolePermission(roles, item.permission)
    : item.roles.some((r) => roles.includes(r));
}

const ROLE_RANK: AppRole[] = ["admin", "manager", "cashier"];

/** Highest role a staff member holds, for display. */
export function primaryRole(roles: AppRole[]): AppRole | undefined {
  return ROLE_RANK.find((r) => roles.includes(r));
}
