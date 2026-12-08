export interface StaffProfileExtra {
  avatarDataUrl?: string;
  nationalId?: string;
  address?: string;
  salary?: string;
  hireDate?: string;
  notes?: string;
}

export interface CustomerProfileExtra {
  avatarDataUrl?: string;
  guaranteeImageDataUrl?: string;
  nationalId?: string;
}

const STAFF_MEDIA_KEY = "liv:staff-profiles-extra-v1";
const CUSTOMER_MEDIA_KEY = "liv:customer-profiles-extra-v1";

let cachedStaffMedia: Record<string, StaffProfileExtra> | null = null;
let cachedCustomerMedia: Record<string, CustomerProfileExtra> | null = null;

export function getStaffProfileExtra(staffId: string): StaffProfileExtra {
  if (typeof window === "undefined") return {};
  if (!cachedStaffMedia) {
    try {
      const raw = localStorage.getItem(STAFF_MEDIA_KEY);
      cachedStaffMedia = raw ? (JSON.parse(raw) as Record<string, StaffProfileExtra>) : {};
    } catch {
      cachedStaffMedia = {};
    }
  }
  return cachedStaffMedia[staffId] ?? {};
}

export function saveStaffProfileExtra(staffId: string, data: StaffProfileExtra): void {
  if (typeof window === "undefined") return;
  getStaffProfileExtra(staffId);
  cachedStaffMedia = { ...(cachedStaffMedia ?? {}), [staffId]: data };
  localStorage.setItem(STAFF_MEDIA_KEY, JSON.stringify(cachedStaffMedia));
  window.dispatchEvent(new CustomEvent("liv:staff-profile-updated"));
}

export function getCustomerProfileExtra(customerId: string): CustomerProfileExtra {
  if (typeof window === "undefined") return {};
  if (!cachedCustomerMedia) {
    try {
      const raw = localStorage.getItem(CUSTOMER_MEDIA_KEY);
      cachedCustomerMedia = raw ? (JSON.parse(raw) as Record<string, CustomerProfileExtra>) : {};
    } catch {
      cachedCustomerMedia = {};
    }
  }
  return cachedCustomerMedia[customerId] ?? {};
}

export function saveCustomerProfileExtra(customerId: string, data: CustomerProfileExtra): void {
  if (typeof window === "undefined") return;
  getCustomerProfileExtra(customerId);
  cachedCustomerMedia = { ...(cachedCustomerMedia ?? {}), [customerId]: data };
  localStorage.setItem(CUSTOMER_MEDIA_KEY, JSON.stringify(cachedCustomerMedia));
}

export function readImageFileAsDataUrl(file: File, maxKb = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxKb * 1024) {
      reject(new Error(`حجم الصورة يتجاوز الحد المسموح (${maxKb} كيلوبايت)`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("تعذر قراءة الصورة"));
    };
    reader.onerror = () => reject(new Error("فشل تحميل الصورة"));
    reader.readAsDataURL(file);
  });
}
