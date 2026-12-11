import { MessageCircle, Phone } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { telHref, whatsappHref } from '../utils/format';

export default function FloatingActions() {
  const { settings } = useSite();
  const c = settings?.contact || {};
  if (!c.whatsapp && !c.phone) return null;
  return (
    <div className="fixed bottom-3 right-3 z-40 flex flex-col gap-2.5 sm:bottom-6 sm:right-6 sm:gap-3">
      {c.phone && (
        <a href={telHref(c.phone)} aria-label="Call us" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-white shadow-glow transition hover:scale-110 sm:h-12 sm:w-12 lg:hidden">
          <Phone className="h-5 w-5" />
        </a>
      )}
      {c.whatsapp && (
        <a href={whatsappHref(c.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110 sm:h-14 sm:w-14">
          <MessageCircle className="h-6 w-6 sm:h-7 sm:w-7" />
        </a>
      )}
    </div>
  );
}
