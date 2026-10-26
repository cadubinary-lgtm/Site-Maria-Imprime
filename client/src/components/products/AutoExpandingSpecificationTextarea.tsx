import * as React from "react";
import { useDialogComposition } from "@/components/ui/dialog";
import { useComposition } from "@/hooks/useComposition";
import { cn } from "@/lib/utils";

const SPECIFICATION_TEXTAREA_CLASS =
  "flex-1 min-h-10 resize-none overflow-y-auto rounded-md border border-input bg-background px-3 py-2 text-sm leading-5 shadow-sm outline-none transition-[height] focus-visible:ring-2 focus-visible:ring-ring";

export function AutoExpandingSpecificationTextarea({
  className,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  value,
  ...props
}: React.ComponentProps<"textarea">) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const dialogComposition = useDialogComposition();
  const frameRef = React.useRef<number | null>(null);
  const resize = React.useCallback(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, []);

  const scheduleResize = React.useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      resize();
    });
  }, [resize]);

  React.useLayoutEffect(() => {
    scheduleResize();
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [value, scheduleResize]);

  React.useEffect(() => {
    const element = textareaRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(scheduleResize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [scheduleResize]);

  const composition = useComposition<HTMLTextAreaElement>({
    onKeyDown: (event) => {
      const isComposing =
        (event.nativeEvent as any).isComposing || dialogComposition.justEndedComposing();
      if (event.key === "Enter" && !event.shiftKey && isComposing) return;
      onKeyDown?.(event);
    },
    onCompositionStart: (event) => {
      dialogComposition.setComposing(true);
      onCompositionStart?.(event);
    },
    onCompositionEnd: (event) => {
      dialogComposition.markCompositionEnd();
      window.setTimeout(() => dialogComposition.setComposing(false), 100);
      onCompositionEnd?.(event);
    },
  });

  return (
    <textarea
      {...props}
      ref={textareaRef}
      value={value}
      rows={1}
      className={cn(SPECIFICATION_TEXTAREA_CLASS, className)}
      onCompositionStart={composition.onCompositionStart}
      onCompositionEnd={composition.onCompositionEnd}
      onKeyDown={composition.onKeyDown}
    />
  );
}
