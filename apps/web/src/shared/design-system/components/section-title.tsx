import type { ReactNode } from "react";

import { Typography, type TypographyAs } from "./typography";

export type SectionTitleProps = {
  action?: ReactNode;
  as?: Extract<TypographyAs, "h1" | "h2">;
  title: string;
};

/**
 * Заголовок экрана или секции экрана.
 *
 * Стандарт кита: типографика `h1` (18 px) и высота строки
 * `--component-page-header-height` — та же, что у `PageHeader`. Высота задана
 * строке, а не контролу, поэтому действие (например, стрик с тач-таргетом
 * 44 px) встаёт внутри строки, не раздвигая отступ до контента.
 *
 * `as` — уровень заголовка для семантики: экранный — `h1` (по умолчанию),
 * секция внутри экрана — `h2`.
 */
export function SectionTitle({ action, as = "h1", title }: SectionTitleProps) {
  return (
    <div className="flex min-h-[var(--component-page-header-height)] min-w-0 items-center justify-between gap-2">
      <Typography as={as} variant="h1">
        {title}
      </Typography>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
