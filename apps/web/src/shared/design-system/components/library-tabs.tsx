import type { ReactNode } from "react";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui/tabs";

export type LibraryTabItem<TValue extends string = string> = {
  id: TValue;
  label: string;
};

export type LibraryTabsProps<TValue extends string = string> = {
  activeTab: TValue;
  onTabChange: (value: TValue) => void;
  renderPanel: (value: TValue) => ReactNode;
  tabs: readonly LibraryTabItem<TValue>[];
};

export function LibraryTabs<TValue extends string>({
  activeTab,
  onTabChange,
  renderPanel,
  tabs,
}: LibraryTabsProps<TValue>) {
  return (
    <Tabs
      className="gap-5"
      onValueChange={(value) => onTabChange(value as TValue)}
      value={activeTab}
    >
      <TabsList className="flex w-full rounded-full bg-accent p-1 group-data-horizontal/tabs:h-[var(--component-tab-height)]">
        {tabs.map((tab) => (
          <TabsTrigger
            className={`h-full min-w-0 rounded-full border-0 p-0 last:flex-none last:px-2 after:hidden
              text-[length:var(--typography-p2-size)] leading-[var(--typography-body-line-height)]
              font-normal text-muted-foreground hover:text-muted-foreground
              data-active:bg-[var(--color-surface-elevated)] data-active:font-medium
              data-active:text-primary data-active:hover:text-primary
              group-data-[variant=default]/tabs-list:data-active:shadow-none`}
            key={tab.id}
            value={tab.id}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent className="mt-0" key={tab.id} value={tab.id}>
          {renderPanel(tab.id)}
        </TabsContent>
      ))}
    </Tabs>
  );
}
