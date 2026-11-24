import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { MobileTabBar } from '../components/layout/MobileTabBar';
import { MobileMoreSheet } from '../components/layout/MobileMoreSheet';
import { Header } from '../components/layout/Header';
import { PWAInstallPrompt } from '../components/pwa/PWAInstallPrompt';
import * as pwaLib from '../lib/pwa';

// Mock contexts
const mockFocusState: {
  timerState: 'idle' | 'running' | 'paused';
  remainingSeconds: number;
} = {
  timerState: 'idle',
  remainingSeconds: 1500,
};

vi.mock('@/context/FocusContext', () => ({
  useFocus: () => mockFocusState,
}));

vi.mock('@/context/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    toggleTheme: vi.fn(),
  }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      displayName: 'Test Operator',
      email: 'test@nayra.os',
      photoURL: null,
      isGuest: false,
    },
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
    continueAsGuest: vi.fn(),
  }),
}));

vi.mock('@/context/DataContext', () => ({
  useData: () => ({
    isSyncing: false,
    syncWithGoogle: vi.fn(),
    reconnectAndSync: vi.fn(),
    isGoogleTokenExpired: false,
    lastSyncTime: new Date('2026-11-24T10:00:00Z'),
  }),
}));

describe('Mobile Navigation & App Shell Architecture (v2.22.0)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFocusState.timerState = 'idle';
    mockFocusState.remainingSeconds = 1500;
  });

  describe('MobileTabBar', () => {
    it('renders 5 primary thumb items: Dashboard, Calendar, Tasks, Focus, and More', () => {
      const handleOpenMore = vi.fn();
      render(
        <MemoryRouter initialEntries={['/']}>
          <MobileTabBar onOpenMore={handleOpenMore} />
        </MemoryRouter>
      );

      expect(screen.getByRole('navigation', { name: 'Mobile Bottom Navigation' })).toBeInTheDocument();
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Calendar')).toBeInTheDocument();
      expect(screen.getByText('Tasks')).toBeInTheDocument();
      expect(screen.getByText('Focus')).toBeInTheDocument();
      expect(screen.getByText('More')).toBeInTheDocument();
    });

    it('triggers onOpenMore when the More thumb button is tapped', () => {
      const handleOpenMore = vi.fn();
      render(
        <MemoryRouter initialEntries={['/']}>
          <MobileTabBar onOpenMore={handleOpenMore} />
        </MemoryRouter>
      );

      const moreButton = screen.getByRole('button', { name: /Open More Modules sheet/i });
      fireEvent.click(moreButton);
      expect(handleOpenMore).toHaveBeenCalledTimes(1);
    });

    it('displays live pomodoro countdown badge when focus timer is running', () => {
      mockFocusState.timerState = 'running';
      mockFocusState.remainingSeconds = 1425; // 23 mins 45 secs -> 23:45

      render(
        <MemoryRouter initialEntries={['/']}>
          <MobileTabBar onOpenMore={vi.fn()} />
        </MemoryRouter>
      );

      expect(screen.getByText('23:45')).toBeInTheDocument();
    });
  });

  describe('MobileMoreSheet', () => {
    it('renders secondary modules, system controls, and profile when opened', () => {
      const handleClose = vi.fn();
      render(
        <MemoryRouter initialEntries={['/']}>
          <MobileMoreSheet isOpen={true} onClose={handleClose} />
        </MemoryRouter>
      );

      expect(screen.getByRole('dialog', { name: 'More Modules and Settings' })).toBeInTheDocument();
      expect(screen.getByText('Habit Tracker')).toBeInTheDocument();
      expect(screen.getByText('Nutrition & Calories')).toBeInTheDocument();
      expect(screen.getByText('CA Foundation Tracker')).toBeInTheDocument();
      expect(screen.getByText('SCInt Semiconductor')).toBeInTheDocument();
      expect(screen.getByText('Productivity Analytics')).toBeInTheDocument();
      expect(screen.getByText('Personal Assistant')).toBeInTheDocument();
      expect(screen.getByText('System Settings')).toBeInTheDocument();
      expect(screen.getByText('Test Operator')).toBeInTheDocument();
      expect(screen.getByText('Dark Mode')).toBeInTheDocument();
    });

    it('dismisses when close button or backdrop is clicked', () => {
      const handleClose = vi.fn();
      render(
        <MemoryRouter initialEntries={['/']}>
          <MobileMoreSheet isOpen={true} onClose={handleClose} />
        </MemoryRouter>
      );

      const closeButton = screen.getByRole('button', { name: 'Close sheet' });
      fireEvent.click(closeButton);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Header Mobile Streamlining', () => {
    it('renders mobile centered title and back button when navigating off dashboard', () => {
      render(
        <MemoryRouter initialEntries={['/calendar']}>
          <Header />
        </MemoryRouter>
      );

      // Section title
      expect(screen.getAllByText('Calendar').length).toBeGreaterThanOrEqual(1);
      // Back button
      const backButton = screen.getByRole('button', { name: 'Go back' });
      expect(backButton).toBeInTheDocument();
    });
  });

  describe('PWAInstallPrompt Positioning', () => {
    it('applies bottom-24 md:bottom-5 class to sit above mobile bottom tab bar', () => {
      vi.spyOn(pwaLib, 'isPWAInstalled').mockReturnValue(false);
      vi.spyOn(pwaLib, 'isIOS').mockReturnValue(false);

      const { container } = render(<PWAInstallPrompt />);

      // Dispatch beforeinstallprompt to reveal prompt
      const mockEvent = new Event('beforeinstallprompt') as any;
      mockEvent.prompt = vi.fn();
      mockEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
      mockEvent.preventDefault = vi.fn();

      fireEvent(window, mockEvent);

      const asideElement = container.querySelector('aside');
      expect(asideElement).toBeInTheDocument();
      expect(asideElement?.className).toContain('bottom-24');
      expect(asideElement?.className).toContain('md:bottom-5');
    });
  });
});
