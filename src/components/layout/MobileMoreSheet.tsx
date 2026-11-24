import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  X,
  Flame,
  UtensilsCrossed,
  BookOpen,
  Cpu,
  Activity,
  Bot,
  Settings,
  Sun,
  Moon,
  RefreshCw,
  LogOut,
  LogIn,
  AlertCircle,
  User,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';

interface MobileMoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SecondaryModuleDef {
  to: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  badge?: string;
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { user, signInWithGoogle, signOut, continueAsGuest } = useAuth();
  const { isSyncing, syncWithGoogle, reconnectAndSync, isGoogleTokenExpired, lastSyncTime } = useData();
  const [isReconnecting, setIsReconnecting] = useState(false);

  // Close sheet when route changes
  const prevPathRef = React.useRef(location.pathname);
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (isOpen) {
        onClose();
      }
    }
  }, [location.pathname, isOpen, onClose]);

  // Handle escape key and lock body scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleNavigate = (path: string) => {
    onClose();
    navigate(path);
  };

  const handleSyncOrReconnect = async () => {
    if (isGoogleTokenExpired) {
      setIsReconnecting(true);
      try {
        await reconnectAndSync();
      } catch (err) {
        console.warn('Reconnect failed:', err);
      } finally {
        setIsReconnecting(false);
      }
    } else {
      await syncWithGoogle();
    }
  };

  const modules: SecondaryModuleDef[] = [
    {
      to: '/habits',
      name: 'Habit Tracker',
      description: 'Streaks & Consistency',
      icon: Flame,
      accentColor: 'bg-orange-500',
    },
    {
      to: '/calories',
      name: 'Nutrition & Calories',
      description: 'Macro Tracking & Fuel',
      icon: UtensilsCrossed,
      accentColor: 'bg-emerald-500',
    },
    {
      to: '/ca-tracker',
      name: 'CA Foundation Tracker',
      description: 'Revision Matrix & Quant',
      icon: BookOpen,
      accentColor: 'bg-sky-500',
    },
    {
      to: '/scint-engine',
      name: 'SCInt Semiconductor',
      description: 'Valuation & Technical Due Diligence',
      icon: Cpu,
      accentColor: 'bg-purple-500',
    },
    {
      to: '/analytics',
      name: 'Productivity Analytics',
      description: 'Matrices, Trends & Heatmaps',
      icon: Activity,
      accentColor: 'bg-teal-500',
    },
    {
      to: '/assistant',
      name: 'Personal Assistant',
      description: 'Autonomous AI Copilot',
      icon: Bot,
      accentColor: 'bg-pink-500',
    },
    {
      to: '/settings',
      name: 'System Settings',
      description: 'Preferences, Keys & Data',
      icon: Settings,
      accentColor: 'bg-zinc-600 dark:bg-zinc-500',
      badge: 'v2.22.0',
    },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
      {/* High-blur Dimming Backdrop (Dismiss on click) */}
      <div
        className="fixed inset-0 bg-black/40 dark:bg-black/65 backdrop-blur-sm animate-fade-in transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* iOS Slide-Up Sheet Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="More Modules and Settings"
        className="relative z-10 w-full max-h-[88vh] flex flex-col rounded-t-[28px] bg-white/95 dark:bg-[#161619]/95 backdrop-blur-3xl border-t border-white/40 dark:border-white/10 shadow-[0_-16px_48px_rgba(0,0,0,0.18)] dark:shadow-[0_-20px_60px_rgba(0,0,0,0.75)] animate-sheet-slide-up overflow-hidden select-none"
        style={{
          paddingBottom: 'max(1.2rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* iOS Grabber Handle */}
        <div className="pt-2.5 pb-1 flex justify-center cursor-pointer" onClick={onClose}>
          <div className="w-10 h-1.5 rounded-full bg-zinc-300/80 dark:bg-zinc-600/80 hover:bg-zinc-400 dark:hover:bg-zinc-500 transition-colors" />
        </div>

        {/* Sheet Top Bar */}
        <div className="flex items-center justify-between px-5 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-base text-zinc-900 dark:text-zinc-100 tracking-tight">
              More Modules
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400">
              NAYRA OS
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="h-8 w-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-90 transition-all cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {/* Secondary Modules Grid */}
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              Applications
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {modules.map((mod) => {
                const Icon = mod.icon;
                const isActive = location.pathname.startsWith(mod.to);
                return (
                  <button
                    key={mod.to}
                    type="button"
                    onClick={() => handleNavigate(mod.to)}
                    className={cn(
                      'w-full flex items-center gap-3 p-2.5 rounded-2xl transition-all duration-200 text-left swiftui-press active:scale-[0.98] cursor-pointer',
                      isActive
                        ? 'bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/20 text-zinc-900 dark:text-zinc-100'
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-200'
                    )}
                  >
                    <div
                      className={cn(
                        'h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm',
                        mod.accentColor
                      )}
                    >
                      <Icon className="h-5 w-5 stroke-[2.2]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-xs tracking-tight truncate">
                          {mod.name}
                        </span>
                        {mod.badge && (
                          <span className="text-[9px] font-mono font-medium px-1.5 py-0.2 rounded-md bg-zinc-200/60 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                            {mod.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate leading-tight">
                        {mod.description}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-zinc-300 dark:text-zinc-600 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* System Quick Controls (Sync & Theme) */}
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              System Controls
            </div>
            <div className="grid grid-cols-2 gap-2">
              {/* Theme Toggle Button */}
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-2.5 p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] swiftui-press active:scale-[0.98] transition-all text-left cursor-pointer"
              >
                <div className="h-8 w-8 rounded-xl bg-amber-500/10 dark:bg-blue-500/15 text-amber-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block truncate">
                    {isDark ? 'Light Mode' : 'Dark Mode'}
                  </span>
                  <span className="text-[10px] text-zinc-400 block truncate">
                    Appearance
                  </span>
                </div>
              </button>

              {/* Google Sync Button */}
              {user && !user.isGuest ? (
                <button
                  type="button"
                  onClick={handleSyncOrReconnect}
                  disabled={isSyncing || isReconnecting}
                  className="flex items-center gap-2.5 p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] swiftui-press active:scale-[0.98] transition-all text-left cursor-pointer disabled:opacity-50"
                >
                  <div className="h-8 w-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <RefreshCw className={cn('h-4 w-4', (isSyncing || isReconnecting) && 'animate-spin')} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block truncate">
                      {isReconnecting ? 'Reconnecting' : isSyncing ? 'Syncing...' : 'Google Sync'}
                    </span>
                    <span className="text-[10px] text-zinc-400 block truncate">
                      {lastSyncTime ? `Synced ${lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Cloud Status'}
                    </span>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    signInWithGoogle();
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] swiftui-press active:scale-[0.98] transition-all text-left cursor-pointer"
                >
                  <div className="h-8 w-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <LogIn className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 block truncate">
                      Google Sync
                    </span>
                    <span className="text-[10px] text-zinc-400 block truncate">
                      Sign in
                    </span>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Profile & Account Section */}
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              Profile & Account
            </div>
            <div className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="h-10 w-10 rounded-xl border border-zinc-200 dark:border-zinc-700 object-cover shrink-0 shadow-sm"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center font-bold text-sm shrink-0">
                    {user?.displayName?.charAt(0).toUpperCase() || <User className="h-5 w-5" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {user?.displayName || 'Anonymous User'}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 truncate">
                    {user?.isGuest ? (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">Guest Mode</span>
                    ) : user ? (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <ShieldCheck className="h-3 w-3" /> Connected
                      </span>
                    ) : (
                      <span>Not Signed In</span>
                    )}
                    {user?.email && (
                      <>
                        <span>•</span>
                        <span className="truncate">{user.email}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Account Action Button */}
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    signOut();
                  }}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/40 swiftui-press active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      continueAsGuest();
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] swiftui-press active:scale-95 transition-all"
                  >
                    Guest
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      signInWithGoogle();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-xs font-semibold shadow-sm swiftui-press active:scale-95 transition-all flex items-center gap-1.5"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
