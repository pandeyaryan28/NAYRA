import React, { useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  Clock,
  MoreHorizontal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFocus } from '@/context/FocusContext';

interface MobileTabBarProps {
  onOpenMore: () => void;
  isMoreOpen?: boolean;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({ onOpenMore, isMoreOpen = false }) => {
  const location = useLocation();
  const { timerState, remainingSeconds } = useFocus();

  // Focus live countdown badge
  const focusCountdownBadge = useMemo(() => {
    if (timerState === 'running') {
      const mins = Math.floor(remainingSeconds / 60);
      const secs = remainingSeconds % 60;
      return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return undefined;
  }, [timerState, remainingSeconds]);

  // Secondary module paths that correspond to the "More" sheet
  const isMoreRouteActive = useMemo(() => {
    const secondaryPaths = [
      '/habits',
      '/calories',
      '/ca-tracker',
      '/scint-engine',
      '/analytics',
      '/assistant',
      '/settings',
    ];
    return secondaryPaths.some((p) => location.pathname.startsWith(p));
  }, [location.pathname]);

  const tabs = [
    {
      id: 'dashboard',
      to: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      isActive: location.pathname === '/',
    },
    {
      id: 'calendar',
      to: '/calendar',
      label: 'Calendar',
      icon: Calendar,
      isActive: location.pathname.startsWith('/calendar'),
    },
    {
      id: 'tasks',
      to: '/tasks',
      label: 'Tasks',
      icon: CheckSquare,
      isActive: location.pathname.startsWith('/tasks'),
    },
    {
      id: 'focus',
      to: '/focus',
      label: 'Focus',
      icon: Clock,
      isActive: location.pathname.startsWith('/focus'),
      badge: focusCountdownBadge,
    },
  ];

  return (
    <nav
      role="navigation"
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-black/[0.08] dark:border-white/10 bg-white/80 dark:bg-[#161619]/85 backdrop-blur-2xl shadow-[0_-4px_24px_rgba(0,0,0,0.06),inset_0_1px_0_0_rgba(255,255,255,0.8)] dark:shadow-[0_-4px_30px_rgba(0,0,0,0.45),inset_0_1px_0_0_rgba(255,255,255,0.08)] select-none"
      style={{
        paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="grid grid-cols-5 h-14 items-center px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.id}
              to={tab.to}
              className={cn(
                'relative flex flex-col items-center justify-center h-full py-1 px-1 rounded-xl transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] swiftui-press active:scale-95 cursor-pointer group',
                tab.isActive
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              )}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
                    tab.isActive && 'scale-110 stroke-[2.2]'
                  )}
                />
                {tab.badge && (
                  <span className="absolute -top-1.5 -right-3 min-w-[16px] h-3.5 px-1 rounded-full bg-indigo-500 text-white text-[9px] font-bold font-mono flex items-center justify-center ring-2 ring-white dark:ring-[#161619] animate-pulse shadow-sm">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={cn(
                  'text-[10px] mt-1 tracking-tight leading-none truncate max-w-full',
                  tab.isActive ? 'font-semibold' : 'font-medium'
                )}
              >
                {tab.label}
              </span>
              {tab.isActive && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400 shadow-[0_0_6px_rgba(37,99,235,0.6)]" />
              )}
            </NavLink>
          );
        })}

        {/* More Tab Button */}
        <button
          type="button"
          onClick={onOpenMore}
          aria-label="Open More Modules sheet"
          aria-expanded={isMoreOpen}
          className={cn(
            'relative flex flex-col items-center justify-center h-full py-1 px-1 rounded-xl transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] swiftui-press active:scale-95 cursor-pointer group',
            isMoreOpen || isMoreRouteActive
              ? 'text-blue-600 dark:text-blue-400 font-semibold'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
          )}
        >
          <div className="relative flex items-center justify-center">
            <MoreHorizontal
              className={cn(
                'h-5 w-5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
                (isMoreOpen || isMoreRouteActive) && 'scale-110 stroke-[2.2]'
              )}
            />
          </div>
          <span
            className={cn(
              'text-[10px] mt-1 tracking-tight leading-none truncate max-w-full',
              isMoreOpen || isMoreRouteActive ? 'font-semibold' : 'font-medium'
            )}
          >
            More
          </span>
          {(isMoreOpen || isMoreRouteActive) && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400 shadow-[0_0_6px_rgba(37,99,235,0.6)]" />
          )}
        </button>
      </div>
    </nav>
  );
};
