import React from 'react';
import {
  BarChart3,
  Calendar,
  LayoutDashboard,
  Link2,
  ListChecks,
  LogOut,
  Palette,
  Sparkles,
  Workflow,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type NavTab =
  | 'dashboard'
  | 'ai-studio'
  | 'calendar'
  | 'queue'
  | 'automations'
  | 'brand'
  | 'channels'
  | 'analytics';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  counts: {
    scheduled: number;
    queue: number;
    activeRules: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile
}: SidebarProps) {
  const { user, profile, signOutUser } = useAuth();

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'ai-studio', label: 'AI Copy Studio', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
    {
      id: 'calendar',
      label: 'Publishing Calendar',
      icon: <Calendar className="w-4 h-4 shrink-0" />,
      count: counts.scheduled
    },
    {
      id: 'queue',
      label: 'Scheduled Queue',
      icon: <ListChecks className="w-4 h-4 shrink-0" />,
      count: counts.queue
    },
    {
      id: 'automations',
      label: 'Automation Engine',
      icon: <Workflow className="w-4 h-4 shrink-0" />,
      count: counts.activeRules
    },
    { id: 'brand', label: 'Brand & Templates', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { id: 'channels', label: 'Social Channels', icon: <Link2 className="w-4 h-4 shrink-0" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> }
  ];

  const handleSelect = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] flex flex-col transition-transform duration-150 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-[#222631] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/image_92636057.png"
              alt="PulseFlow AI logo"
              className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-[#222631] shrink-0"
            />
            <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-[#F4F4F6] whitespace-nowrap">
              PulseFlow AI
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary sections">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[40px] px-3 py-2 rounded-md flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#171A21] hover:text-slate-900 dark:hover:text-[#F4F4F6]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 pl-2">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-[#222631] space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || user.displayName || 'Account avatar'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#222631] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {(profile?.displayName || user?.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900 dark:text-[#F4F4F6] truncate">
                {profile?.displayName || user?.displayName || 'Workspace User'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user?.email || ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-md border border-slate-200 dark:border-[#222631] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171A21] flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
