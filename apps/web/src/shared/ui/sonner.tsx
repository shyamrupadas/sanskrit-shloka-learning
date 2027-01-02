import type { CSSProperties } from "react";
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner } from "sonner";

import { strings } from "@/shared/i18n";

const topOffset = "calc(env(safe-area-inset-top) + var(--space-4))";

export function Toaster() {
  return (
    <Sonner
      className="font-sans!"
      containerAriaLabel={strings.common.notifications}
      duration={4000}
      icons={{
        error: <OctagonXIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
        success: <CircleCheckIcon className="size-4 text-[color:var(--color-success-border)]" />,
        warning: <TriangleAlertIcon className="size-4" />,
      }}
      mobileOffset={{ left: 0, right: 0, top: topOffset }}
      offset={{ top: topOffset }}
      position="top-center"
      style={
        {
          "--normal-bg": "var(--foreground)",
          "--normal-text": "var(--inverse-foreground)",
          "--border-radius": "var(--radius-pill-token)",
        } as CSSProperties
      }
      theme="dark"
      toastOptions={{
        classNames: {
          icon: "m-0! [&_svg]:m-0!",
          title: "leading-[var(--typography-body-line-height)]! font-normal!",
          toast:
            "inset-x-0 mx-auto min-h-10 w-fit! max-w-[min(100%,calc(100vw-2*var(--space-4)))] gap-1! border-0! px-3! py-2! text-[length:var(--typography-p2-size)]! shadow-none! focus-visible:outline-2! focus-visible:outline-ring!",
        },
      }}
    />
  );
}
