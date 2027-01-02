import { Check } from "lucide-react";

export function CheckIcon({
  className,
  variant = "regular",
}: {
  className?: string;
  variant?: "regular" | "bold";
}) {
  const isBold = variant === "bold";

  return (
    <Check
      aria-hidden="true"
      className={className}
      nonScalingStroke={isBold}
      strokeLinecap={isBold ? "butt" : "round"}
      strokeLinejoin={isBold ? "miter" : "round"}
      strokeWidth={isBold ? 3.2 : undefined}
    />
  );
}
