import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PasswordVisibilityFieldProps = React.ComponentProps<typeof Input> & {
  toggleLabel?: string;
};

export function PasswordVisibilityField({
  className,
  toggleLabel = "Mostrar senha",
  ...props
}: PasswordVisibilityFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("pr-10", className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Ocultar senha" : toggleLabel}
        title={visible ? "Ocultar senha" : toggleLabel}
      >
        {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
      </Button>
    </div>
  );
}
