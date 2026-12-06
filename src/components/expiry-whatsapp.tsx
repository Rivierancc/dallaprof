import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { expiryWhatsAppLink, type ExpiryNotificationSettings } from '@/lib/expiry-notifications';
import type { ProductExpiry } from '@/lib/product-expiry';

export function ExpiryWhatsApp({ settings, rows, today }: { settings: ExpiryNotificationSettings | null | undefined; rows: ProductExpiry[]; today: string }) {
  if (!settings) return null;
  return <div className="flex flex-wrap gap-2">
    {[settings.phone1, settings.phone2].map((phone, index) => {
      const href = expiryWhatsAppLink(phone, rows, today);
      return href ? <Button key={index} asChild variant="outline"><a href={href} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp {phone}</a></Button> : null;
    })}
  </div>;
}