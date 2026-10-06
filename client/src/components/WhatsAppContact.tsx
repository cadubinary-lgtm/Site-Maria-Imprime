import { whatsappHref } from "@/lib/contact";

export function WhatsAppContact({ value }: { value: unknown }) {
  const href = whatsappHref(value);
  if (!href) return <span className="text-gray-400 italic text-xs">Não informado</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[#25D366] hover:text-[#128C7E] hover:underline">
      <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-hidden="true" focusable="false">
        <circle cx="16" cy="16" r="15" fill="#25D366" />
        <path fill="#fff" d="M23.47 8.53A10.48 10.48 0 0 0 16 5.43c-5.8 0-10.52 4.72-10.52 10.52 0 1.85.48 3.65 1.4 5.24L5.38 26.57l5.5-1.44a10.5 10.5 0 0 0 5.12 1.31h.01c5.8 0 10.52-4.72 10.52-10.52 0-2.81-1.09-5.45-3.06-7.39Zm-7.47 16.1h-.01a8.72 8.72 0 0 1-4.45-1.22l-.32-.19-3.27.86.87-3.19-.21-.33a8.72 8.72 0 0 1-1.34-4.61c0-4.81 3.91-8.72 8.73-8.72 2.33 0 4.52.91 6.17 2.56a8.67 8.67 0 0 1 2.55 6.18c0 4.81-3.92 8.72-8.72 8.72Zm4.78-6.54c-.26-.13-1.54-.76-1.78-.85-.24-.09-.41-.13-.58.13-.17.26-.67.85-.82 1.02-.15.17-.3.2-.56.07-.26-.13-1.1-.4-2.1-1.27-.78-.69-1.31-1.54-1.46-1.8-.15-.26-.02-.4.11-.53.12-.12.26-.3.39-.45.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45-.07-.13-.58-1.4-.8-1.92-.21-.5-.43-.43-.58-.44h-.49c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.15 0 1.27.92 2.49 1.05 2.66.13.17 1.81 2.76 4.39 3.87.61.26 1.09.42 1.46.54.61.19 1.16.16 1.6.1.49-.07 1.54-.63 1.76-1.24.22-.61.22-1.13.15-1.24-.06-.11-.24-.17-.5-.3Z" />
      </svg>
      <span>{String(value)}</span>
    </a>
  );
}
