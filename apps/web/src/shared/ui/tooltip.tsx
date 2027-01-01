import { useRef, useState, type ReactElement } from "react";
import { CircleHelp } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";

import { designTokens } from "@/shared/design-system/tokens";

export type TooltipProps = { content: string } & (
  | { label: string; trigger?: never }
  | { label?: never; trigger: ReactElement }
);

export function Tooltip({ content, label, trigger }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const touchPressRef = useRef(false);

  return (
    <TooltipPrimitive.Provider delayDuration={0}>
      <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger
          asChild={Boolean(trigger)}
          data-slot="tooltip-trigger"
          ref={triggerRef}
          aria-label={label}
          className={trigger ? undefined : "relative shrink-0 rounded-sm text-primary outline-none after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-ring"}
          onPointerDown={(event) => {
            touchPressRef.current = event.pointerType === "touch";
            if (touchPressRef.current) {
              // Keep Radix from closing on pointerdown before the tap toggles it.
              event.preventDefault();
            }
          }}
          onClick={(event) => {
            if (touchPressRef.current && event.detail > 0) {
              event.preventDefault();
              setOpen((previous) => !previous);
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
            className="z-50 inline-flex w-fit max-w-[min(var(--container-xs),var(--radix-tooltip-content-available-width))] origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs wrap-anywhere text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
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
            side="top"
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
