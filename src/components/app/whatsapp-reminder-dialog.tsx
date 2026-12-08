import { MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { normalizeWhatsAppNumber } from "@/components/app/whatsapp-link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { openSocialPlatform } from "@/lib/social-links";

export interface ReminderTemplate {
  label: string;
  body: string;
}

interface WhatsAppReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipientName: string;
  phone: string | null | undefined;
  templates: ReminderTemplate[];
  title?: string;
}

export function WhatsAppReminderDialog({
  open,
  onOpenChange,
  recipientName,
  phone,
  templates,
  title = "إرسال تذكير عبر واتساب",
}: WhatsAppReminderDialogProps) {
  const [message, setMessage] = useState(templates[0]?.body ?? "");

  useEffect(() => {
    if (open) {
      setMessage(templates[0]?.body ?? "");
    }
  }, [open, templates]);

  const normalized = normalizeWhatsAppNumber(phone);

  const handleSend = () => {
    if (!normalized) {
      toast.error(`لا يوجد رقم هاتف صحيح مسجل لـ "${recipientName}"`);
      return;
    }
    if (!message.trim()) {
      toast.error("اكتب نص التذكير أولاً");
      return;
    }
    const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message.trim())}`;
    openSocialPlatform("whatsapp", url);
    toast.success(`تم فتح واتساب لإرسال التذكير إلى ${recipientName}`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5 text-emerald-600" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>
            المستلم: <strong>{recipientName}</strong>{" "}
            {phone ? (
              <span dir="ltr" className="num">
                ({phone})
              </span>
            ) : (
              "(لا يوجد رقم مسجل)"
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {templates.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <Button
                  key={t.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => setMessage(t.body)}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          )}

          <Textarea
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="اكتب رسالة التذكير المنظمة هنا..."
          />
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button
            type="button"
            onClick={handleSend}
            disabled={!normalized}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Send className="size-4" />
            <span>إرسال على واتساب</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
