import React from "react";
import {
  DashboardIcon,
  SparklesIcon,
  CalendarIcon,
  QueueIcon,
  BoltIcon,
} from "./Icons";
import { getAiModeInfo } from "../services/aiService";

export default function Sidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile,
}) {
  const aiInfo = getAiModeInfo();

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: <DashboardIcon /> },
    { id: "ai-generator", label: "AI Copy Studio", icon: <SparklesIcon /> },
    {
      id: "calendar",
      label: "Publishing Calendar",
      icon: <CalendarIcon />,
      badge: counts.scheduled,
    },
    {
      id: "queue",
      label: "Scheduled Queue",
      icon: <QueueIcon />,
      badge: counts.queue,
    },
    {
      id: "automation",
      label: "Automation Rules",
      icon: <BoltIcon />,
      badge: counts.activeRules,
    },
  ];

  const handleNav = (id) => {
    onSelectTab(id);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? "open" : ""}`}
        onClick={onCloseMobile}
      />
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <SparklesIcon size={20} />
          </div>
          <div>
            <div className="brand-title">PulseFlow AI</div>
            <div className="brand-sub">Social Automation Studio</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary Navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => handleNav(item.id)}
            >
              <span className="nav-item-left">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {typeof item.badge === "number" && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div
            className={`ai-status-card ${aiInfo.mode === "live" ? "live" : "demo"}`}
          >
            <div className="ai-status-row">
              <span className="status-dot" />
              <span>
                {aiInfo.mode === "live" ? "Live API Connected" : "Demo AI Mode"}
              </span>
            </div>
            <div className="ai-status-detail">
              {aiInfo.mode === "live"
                ? aiInfo.model
                : "Local generation, no API key"}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
