"use client";

import { type ReactNode, useState } from "react";

type GroupMobileTabsProps = {
  members: ReactNode;
  transactions: ReactNode;
};

type GroupTab = "members" | "transactions";

export function GroupMobileTabs({ members, transactions }: GroupMobileTabsProps) {
  const [activeTab, setActiveTab] = useState<GroupTab>("transactions");

  return (
    <div className="group-mobile-tabs">
      <div className="group-mobile-tabs__nav" role="tablist" aria-label="Group views">
        <button
          className={`group-mobile-tabs__tab ${activeTab === "transactions" ? "is-active" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "transactions"}
          onClick={() => setActiveTab("transactions")}
        >
          Transactions
        </button>
        <button
          className={`group-mobile-tabs__tab ${activeTab === "members" ? "is-active" : ""}`}
          type="button"
          role="tab"
          aria-selected={activeTab === "members"}
          onClick={() => setActiveTab("members")}
        >
          Members
        </button>
      </div>
      <div className="group-mobile-tabs__panels">
        <div
          className={`group-mobile-tabs__panel ${activeTab === "members" ? "is-active" : ""}`}
          role="tabpanel"
        >
          {members}
        </div>
        <div
          className={`group-mobile-tabs__panel ${activeTab === "transactions" ? "is-active" : ""}`}
          role="tabpanel"
        >
          {transactions}
        </div>
      </div>
    </div>
  );
}
