import React from 'react';
import { Globe, Menu, Moon, Plus, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { COMMON_TIMEZONES } from '../utils/dateUtils';
import type { NavTab } from './Sidebar';

const TAB_HEADINGS: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  'ai-studio': 'AI Copy Studio',
  calendar: 'Publishing Calendar',
  queue: 'Scheduled Queue',
  automations: 'Automation Engine',
  brand: 'Brand & Templates',
  channels: 'Social Channels',
  analytics: 'Operational Analytics'
};

interface HeaderProps {
  activeTab: NavTab;
  onNewPost: () => void;
  onOpenMobileMenu: () => void;
}

export default function Header({ activeTab, onNewPost, onOpenMobileMenu }: HeaderProps) {
  const { theme, toggleTheme, timezone, updateTimezone } = useAuth();

  const tzOptions = COMMON_TIMEZONES.includes(timezone)
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES];

  return (
    <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-[#222631] bg-white/95 dark:bg-[#111318]/95 backdrop-blur-sm flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-[#222631] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
            Workspace
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F4F4F6] truncate">
            {TAB_HEADINGS[activeTab]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <label className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-[#222631] bg-slate-50 dark:bg-[#09090B] text-xs text-slate-600 dark:text-slate-300">
          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="sr-only">Workspace timezone</span>
          <select
            aria-label="Workspace timezone"
            value={timezone}
            onChange={(e) => void updateTimezone(e.target.value)}
            className="bg-transparent text-xs font-mono-tabular focus:outline-none cursor-pointer text-slate-700 dark:text-slate-200"
          >
            {tzOptions.map((tz) => (
              <option key={tz} value={tz} className="bg-white dark:bg-[#111318] text-slate-900 dark:text-slate-100">
                {tz}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => void toggleTheme()}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#09090B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onNewPost}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Post</span>
        </button>
      </div>
    </header>
  );
}
