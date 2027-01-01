import { useEffect, useRef, useState, type ReactElement } from "react";
import { CircleHelp } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";

import { designTokens } from "@/shared/design-system/tokens";
import { cn } from "@/shared/lib/utils";

export type TooltipProps = {
  autoCloseDelay?: number;
  content: string;
  side?: "top" | "bottom";
} & (
  | { label: string; trigger?: never }
  | { label?: never; trigger: ReactElement }
);

export function Tooltip({ autoCloseDelay, content, label, side = "top", trigger }: TooltipProps) {
  const [activation, setActivation] = useState<"hint" | "click" | "dismissed" | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const touchPressRef = useRef(false);

  const resetDismissed = () => {
    setActivation((previous) => previous === "dismissed" ? null : previous);
  };

  useEffect(() => {
    if (!activation || activation === "dismissed" || autoCloseDelay === undefined) return;

    const timeout = window.setTimeout(() => setActivation(null), autoCloseDelay);
    return () => window.clearTimeout(timeout);
  }, [activation, autoCloseDelay]);

  return (
    <TooltipPrimitive.Provider delayDuration={autoCloseDelay === undefined ? 0 : 200} skipDelayDuration={0}>
      <TooltipPrimitive.Root
        open={activation === "hint" || activation === "click"}
        onOpenChange={(open) => setActivation((previous) => open ? previous ?? "hint" : null)}
      >
        <TooltipPrimitive.Trigger
          asChild={Boolean(trigger)}
          data-slot="tooltip-trigger"
          ref={triggerRef}
          aria-label={label}
          className={trigger ? undefined : "relative shrink-0 rounded-sm text-primary outline-none after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-ring"}
          onBlur={resetDismissed}
          onPointerLeave={resetDismissed}
          onPointerMove={(event) => {
            if (autoCloseDelay !== undefined && event.pointerType !== "mouse") event.preventDefault();
          }}
          onPointerDown={(event) => {
            touchPressRef.current = event.pointerType === "touch";
            if (touchPressRef.current || autoCloseDelay !== undefined) {
              // Let click handle closing for triggers that toggle.
              event.preventDefault();
            }
          }}
          onClick={(event) => {
            if (autoCloseDelay !== undefined) {
              event.preventDefault();
              // Keep a hover already scheduled by Radix from reopening a dismissed tooltip.
              setActivation((previous) => previous === "click" ? "dismissed" : "click");
            } else if (touchPressRef.current && event.detail > 0) {
              event.preventDefault();
              setActivation((previous) => previous === null ? "click" : null);
            }
            touchPressRef.current = false;
          }}
          type="button"
        >
          {trigger ?? <CircleHelp
            aria-hidden="true"
            className="size-[var(--component-help-tooltip-icon-size)]"
          />}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            data-slot="tooltip-content"
            className={cn(
              "z-50 inline-flex w-fit origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs wrap-anywhere text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
              trigger
                ? "max-w-[min(var(--container-xs),var(--radix-tooltip-content-available-width))]"
                : "max-w-[min(var(--component-help-tooltip-max-width),var(--radix-tooltip-content-available-width))] font-normal",
            )}
            align="end"
            collisionPadding={designTokens.spacing.screenGutter.value}
            onPointerDownOutside={(event) => {
              if (
                event.target instanceof Node &&
                triggerRef.current?.contains(event.target)
              ) {
                event.preventDefault();
              }
            }}
            side={side}
            sideOffset={7}
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-foreground" height={8} width={14} />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
