import { useId, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { Typography } from "./typography";

export type TipAccordionItemProps = {
  defaultExpanded?: boolean;
  text: string;
  title: string;
};

export function TipAccordionItem({
  defaultExpanded = false,
  text,
  title,
}: TipAccordionItemProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const contentId = useId();
  const Indicator = isExpanded ? ChevronDown : ChevronRight;

  return (
    <article className="flex flex-col gap-2.5 rounded-xl border bg-card p-[var(--component-card-padding)] [border-color:var(--component-tip-accordion-border)]">
      <button
        aria-controls={contentId}
        aria-expanded={isExpanded}
        className="flex w-full items-center gap-2 text-left"
        onClick={() => setIsExpanded((current) => !current)}
        type="button"
      >
        <Typography
          as="span"
          className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]"
          variant="h3"
        >
          {title}
        </Typography>
        <Indicator
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground"
        />
      </button>
      {isExpanded ? (
        <Typography
          className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
          id={contentId}
          tone="muted"
          variant="p2"
        >
          {text}
        </Typography>
      ) : null}
    </article>
  );
}
