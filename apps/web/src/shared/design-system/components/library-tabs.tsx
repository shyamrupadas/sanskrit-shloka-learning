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
      <TabsList className="flex h-[var(--component-tab-height)] w-full items-center justify-start gap-1 rounded-none bg-transparent p-0 px-1">
        {tabs.map((tab) => (
          <TabsTrigger
            className="h-9 flex-none rounded-full border-0 px-2.5 text-[length:var(--component-tab-label-size)] font-medium text-muted-foreground shadow-none after:hidden hover:text-muted-foreground data-active:bg-accent data-active:font-semibold data-active:text-accent-foreground data-active:shadow-none"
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
