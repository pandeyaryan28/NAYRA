import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import App from '../App';
import { SwiftUISheet } from '../components/swiftui/SwiftUISheet';
import { Modal } from '../components/common/Modal';

describe('NAYRA Mobile Native Experience & Navigation Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders MobileTabBar and navigates between Dashboard, Calendar, Tasks, and Focus on mobile', async () => {
    render(<App />);

    // 1. Locate Mobile Bottom Tab Bar navigation element
    const mobileNav = screen.getByRole('navigation', { name: /Mobile Bottom Navigation/i });
    expect(mobileNav).toBeInTheDocument();
    expect(mobileNav).toHaveClass('md:hidden');

    // 2. Verify existence of primary mobile tabs & more button
    const dashboardTab = within(mobileNav).getByRole('link', { name: /Dashboard/i });
    const calendarTab = within(mobileNav).getByRole('link', { name: /Calendar/i });
    const tasksTab = within(mobileNav).getByRole('link', { name: /Tasks/i });
    const focusTab = within(mobileNav).getByRole('link', { name: /Focus/i });
    const moreBtn = within(mobileNav).getByRole('button', { name: /Open More Modules sheet/i });

    expect(dashboardTab).toBeInTheDocument();
    expect(calendarTab).toBeInTheDocument();
    expect(tasksTab).toBeInTheDocument();
    expect(focusTab).toBeInTheDocument();
    expect(moreBtn).toBeInTheDocument();

    // Initial state: Dashboard is active
    expect(screen.getByText('Command & Execution Center')).toBeInTheDocument();

    // 3. Navigate to Calendar via MobileTabBar
    fireEvent.click(calendarTab);
    await waitFor(() => {
      expect(screen.getByText('Create')).toBeInTheDocument();
      expect(screen.getByText('Today')).toBeInTheDocument();
    });

    // 4. Navigate to Tasks via MobileTabBar
    fireEvent.click(tasksTab);
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Add a task (press Enter to save)...')).toBeInTheDocument();
    });

    // 5. Navigate to Focus via MobileTabBar
    fireEvent.click(focusTab);
    await waitFor(() => {
      expect(screen.getAllByText('Focus Lab').length).toBeGreaterThan(0);
    });

    // 6. Navigate back to Dashboard via MobileTabBar
    fireEvent.click(dashboardTab);
    await waitFor(() => {
      expect(screen.getByText('Command & Execution Center')).toBeInTheDocument();
    });
  });

  it('opens MobileMoreSheet and navigates to secondary modules (Habits, CA Tracker, Settings)', async () => {
    render(<App />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Bottom Navigation/i });
    const moreBtn = within(mobileNav).getByRole('button', { name: /Open More Modules sheet/i });

    // Open More Sheet
    fireEvent.click(moreBtn);

    const sheetDialog = await screen.findByRole('dialog', { name: /More Modules and Settings/i });
    expect(sheetDialog).toBeInTheDocument();
    expect(sheetDialog).toHaveClass('animate-sheet-slide-up');

    // Check secondary modules present
    expect(within(sheetDialog).getByText('Habit Tracker')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('Nutrition & Calories')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('CA Foundation Tracker')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('SCInt Semiconductor')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('Productivity Analytics')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('Personal Assistant')).toBeInTheDocument();
    expect(within(sheetDialog).getByText('System Settings')).toBeInTheDocument();

    // Navigate to Habit Tracker
    fireEvent.click(within(sheetDialog).getByText('Habit Tracker'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /More Modules and Settings/i })).not.toBeInTheDocument();
      expect(screen.getByText('New Habit')).toBeInTheDocument();
    });

    // Re-open More Sheet and Navigate to CA Foundation Tracker
    fireEvent.click(moreBtn);
    const sheetDialog2 = await screen.findByRole('dialog', { name: /More Modules and Settings/i });
    fireEvent.click(within(sheetDialog2).getByText('CA Foundation Tracker'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /More Modules and Settings/i })).not.toBeInTheDocument();
      expect(screen.getByText('Command Center')).toBeInTheDocument();
    });

    // Re-open More Sheet and Navigate to System Settings
    fireEvent.click(moreBtn);
    const sheetDialog3 = await screen.findByRole('dialog', { name: /More Modules and Settings/i });
    fireEvent.click(within(sheetDialog3).getByText('System Settings'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /More Modules and Settings/i })).not.toBeInTheDocument();
      expect(screen.getByText('Google Cloud & Account Integration')).toBeInTheDocument();
    });
  });

  it('displays live timer countdown badge on Focus tab during active session', async () => {
    // 1. Initial render without active session: no badge
    const { unmount } = render(<App />);
    const mobileNav = screen.getByRole('navigation', { name: /Mobile Bottom Navigation/i });
    const focusTab = within(mobileNav).getByRole('link', { name: /Focus/i });

    // No pulse countdown badge on focus tab initially
    expect(within(focusTab).queryByText(/^[0-9]+:[0-9]{2}$/)).not.toBeInTheDocument();
    unmount();

    // 2. Pre-seed active running timer (1475 seconds = 24:35)
    window.localStorage.setItem(
      'nayra_focus_engine_state',
      JSON.stringify({
        mode: 'focus',
        timerState: 'running',
        remainingSeconds: 1475,
        targetEndTime: Date.now() + 1475 * 1000,
        currentCycle: 1,
        selectedTaskId: null,
      })
    );

    render(<App />);

    const mobileNavWithTimer = screen.getByRole('navigation', { name: /Mobile Bottom Navigation/i });
    const focusTabWithTimer = within(mobileNavWithTimer).getByRole('link', { name: /Focus/i });

    // Focus tab should now render the live badge
    await waitFor(() => {
      const badge = within(focusTabWithTimer).getByText('24:35');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('animate-pulse');
      expect(badge).toHaveClass('bg-indigo-500');
    });
  });

  it('renders modals with native Apple iOS bottom sheet styling on mobile', () => {
    const handleClose = vi.fn();
    const { container, rerender } = render(
      <SwiftUISheet
        isOpen={true}
        onClose={handleClose}
        title="Schedule Task"
        description="Choose time and priority"
      >
        <p>Sheet Body Content</p>
      </SwiftUISheet>
    );

    // Outer wrapper must align to bottom on mobile, center on sm+
    const outerWrapper = container.firstElementChild as HTMLElement;
    expect(outerWrapper).toHaveClass('items-end', 'sm:items-center', 'p-0', 'sm:p-4');

    // Dialog card must have rounded-t-3xl on mobile and slide-up animation
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('rounded-t-3xl', 'sm:rounded-2xl', 'max-h-[88dvh]', 'animate-sheet-slide-up');

    // Pill grabber handle must exist and be hidden on desktop (sm:hidden)
    const grabber = dialog.querySelector('.w-10.h-1\\.5.rounded-full.sm\\:hidden');
    expect(grabber).toBeInTheDocument();

    // Verify Modal wrapper renders the same SwiftUISheet structure
    rerender(
      <Modal
        isOpen={true}
        onClose={handleClose}
        title="Quick Edit Modal"
      >
        <p>Modal Body</p>
      </Modal>
    );

    const modalDialog = screen.getByRole('dialog');
    expect(modalDialog).toHaveClass('rounded-t-3xl', 'animate-sheet-slide-up');
    expect(modalDialog.querySelector('.w-10.h-1\\.5.rounded-full.sm\\:hidden')).toBeInTheDocument();
  });

  it('renders TasksView mobile filter pills and verifies quick add functionality', async () => {
    render(<App />);

    // Navigate to Tasks
    const mobileNav = screen.getByRole('navigation', { name: /Mobile Bottom Navigation/i });
    const tasksTab = within(mobileNav).getByRole('link', { name: /Tasks/i });
    fireEvent.click(tasksTab);

    // Verify mobile filter pills are rendered
    const todayPill = await screen.findByTestId('mobile-pill-today');
    const upcomingPill = screen.getByTestId('mobile-pill-upcoming');
    const allPill = screen.getByTestId('mobile-pill-all');
    const flaggedPill = screen.getByTestId('mobile-pill-flagged');

    expect(todayPill).toBeInTheDocument();
    expect(upcomingPill).toBeInTheDocument();
    expect(allPill).toBeInTheDocument();
    expect(flaggedPill).toBeInTheDocument();

    // Switch between filter pills and verify active styling
    fireEvent.click(upcomingPill);
    expect(upcomingPill).toHaveClass('bg-[#FF9500]', 'text-white');

    fireEvent.click(allPill);
    expect(allPill).toHaveClass('bg-[#5856D6]', 'text-white');

    fireEvent.click(flaggedPill);
    expect(flaggedPill).toHaveClass('bg-[#FF9F0A]', 'text-white');

    // Verify Mobile Floating Action Button (FAB)
    const fabButton = screen.getByTestId('mobile-task-fab');
    expect(fabButton).toBeInTheDocument();
    expect(fabButton).toHaveClass('md:hidden', 'fixed', 'bottom-24', 'right-4');

    // Test Quick Add task functionality
    const quickInput = screen.getByPlaceholderText('Add a task (press Enter to save)...');
    expect(quickInput).toBeInTheDocument();

    const taskTitle = 'Mobile Fluid Polish Verification';
    fireEvent.change(quickInput, { target: { value: taskTitle } });
    fireEvent.submit(quickInput.closest('form')!);

    await waitFor(() => {
      expect(screen.getByText(taskTitle)).toBeInTheDocument();
    });
  });
});
