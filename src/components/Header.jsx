import React from "react";
import { MenuIcon, PlusIcon, SunIcon, MoonIcon } from "./Icons";

const TAB_TITLES = {
  dashboard: "Dashboard",
  "ai-generator": "AI Copy Studio",
  calendar: "Publishing Calendar",
  queue: "Scheduled Queue",
  automation: "Automation Rules",
};

export default function Header({
  activeTab,
  theme,
  onToggleTheme,
  onNewPost,
  onOpenMobileMenu,
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <MenuIcon />
        </button>
        <h1 className="page-title">
          {TAB_TITLES[activeTab] || "PulseFlow AI"}
        </h1>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          title={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          aria-label="Toggle color theme"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>
        <button type="button" className="btn btn-primary" onClick={onNewPost}>
          <PlusIcon />
          <span>New Post</span>
        </button>
      </div>
    </header>
  );
}
