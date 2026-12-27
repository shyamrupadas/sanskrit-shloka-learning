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
    <article className="relative after:absolute after:inset-x-0 after:bottom-0 after:left-6.5 after:h-px after:bg-[var(--component-tip-accordion-border)] last:after:hidden">
      <button
        aria-controls={contentId}
        aria-expanded={isExpanded}
        className="flex w-full items-center gap-2 py-5 text-left"
        onClick={() => setIsExpanded((current) => !current)}
        type="button"
      >
        <Indicator
          aria-hidden="true"
          className="size-4.5 shrink-0 text-[color:var(--color-text-tertiary)]"
        />
        <Typography
          as="span"
          className="min-w-0 flex-1 [overflow-wrap:anywhere]"
          variant="p3"
          weight={isExpanded ? "medium" : "normal"}
        >
          {title}
        </Typography>
      </button>
      {isExpanded ? (
        <Typography
          className="-mt-1 pb-5 pl-6.5 whitespace-pre-wrap [overflow-wrap:anywhere]"
          id={contentId}
          variant="p3"
        >
          {text}
        </Typography>
      ) : null}
    </article>
  );
}
