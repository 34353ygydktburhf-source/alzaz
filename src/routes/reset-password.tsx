import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: pageMeta("تعيين كلمة مرور جديدة", "عيّن كلمة مرور جديدة لحسابك في LIV Cashier."),
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
    if (password !== confirm) return setError("كلمتا المرور غير متطابقتين");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return setError("تعذر تحديث كلمة المرور، اطلب رابطًا جديدًا");
    toast.success("تم تحديث كلمة المرور");
    void navigate({ to: "/dashboard", replace: true });
  }

  return (
    <AuthLayout>
      <h1 className="text-display">كلمة مرور جديدة</h1>
      <p className="mt-1.5 text-body text-muted-foreground">
        {ready
          ? "اختر كلمة مرور قوية لحسابك."
          : "افتح هذه الصفحة من الرابط المرسل إلى بريدك الإلكتروني."}
      </p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
        <FormField id="password" label="كلمة المرور الجديدة" hint="8 أحرف على الأقل" required>
          <Input
            id="password"
            type="password"
            dir="ltr"
            inputSize="lg"
            className="text-end"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={!ready}
            autoComplete="new-password"
          />
        </FormField>
        <FormField id="confirm" label="تأكيد كلمة المرور" required>
          <Input
            id="confirm"
            type="password"
            dir="ltr"
            inputSize="lg"
            className="text-end"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={!ready}
            autoComplete="new-password"
          />
        </FormField>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive-soft px-3 py-2.5 text-caption font-medium text-destructive"
          >
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block loading={loading} disabled={!ready}>
          حفظ كلمة المرور
        </Button>
      </form>
    </AuthLayout>
  );
}
