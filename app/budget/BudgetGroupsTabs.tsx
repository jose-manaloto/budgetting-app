"use client";

import { type ReactNode, useState } from "react";

type BudgetGroupsTabsProps = {
  archived: ReactNode;
  current: ReactNode;
};

type GroupsTab = "archived" | "current";

export function BudgetGroupsTabs({ archived, current }: BudgetGroupsTabsProps) {
  const [activeTab, setActiveTab] = useState<GroupsTab>("current");

  return (
    <div className="budget-groups-tabs">
      <div className="budget-groups-tabs__nav" role="tablist" aria-label="Budget groups">
        <button
          className={`budget-groups-tabs__tab ${activeTab === "current" ? "is-active" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "current"}
          onClick={() => setActiveTab("current")}
        >
          Current
        </button>
        <button
          className={`budget-groups-tabs__tab ${activeTab === "archived" ? "is-active" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "archived"}
          onClick={() => setActiveTab("archived")}
        >
          Archived
        </button>
      </div>
      <div className="budget-groups-tabs__panels">
        <div
          className={`budget-groups-tabs__panel ${activeTab === "current" ? "is-active" : ""}`}
          role="tabpanel"
        >
          {current}
        </div>
        <div
          className={`budget-groups-tabs__panel ${activeTab === "archived" ? "is-active" : ""}`}
          role="tabpanel"
        >
          {archived}
        </div>
      </div>
    </div>
  );
}
