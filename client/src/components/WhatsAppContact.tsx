import { MessageCircle } from "lucide-react";
import { whatsappHref } from "@/lib/contact";

export function WhatsAppContact({ value }: { value: unknown }) {
  const href = whatsappHref(value);
  if (!href) return <span className="text-gray-400 italic text-xs">Não informado</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-green-600 hover:text-green-700 hover:underline">
      <MessageCircle className="h-4 w-4 fill-current" aria-hidden="true" />
      <span>{String(value)}</span>
    </a>
  );
}
