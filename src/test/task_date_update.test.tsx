import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TasksView } from '../views/TasksView';
import { DataProvider } from '../context/DataContext';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { FocusProvider } from '../context/FocusContext';
import { CATrackerProvider } from '../context/CATrackerContext';
import { MemoryRouter } from 'react-router-dom';
import { format, addDays } from 'date-fns';

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider>
    <AuthProvider>
      <DataProvider>
        <CATrackerProvider>
          <FocusProvider>
            <MemoryRouter initialEntries={['/tasks']}>
              {children}
            </MemoryRouter>
          </FocusProvider>
        </CATrackerProvider>
      </DataProvider>
    </AuthProvider>
  </ThemeProvider>
);

describe('Task Date Add, Update & Clear', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('allows adding, updating, and clearing a due date on an existing task in Edit Task Modal', async () => {
    const initialTasks = [
      {
        id: 'task_nodate',
        title: 'Task Without Date',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'medium',
        starred: false,
        totalFocusSeconds: 0,
        pomodoroCount: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ];
    window.localStorage.setItem('nayra_test_operator_id_tasks', JSON.stringify(initialTasks));

    render(
      <TestWrapper>
        <TasksView />
      </TestWrapper>
    );

    // Task appears and has quick add-date button
    const taskTitleEl = await screen.findByText('Task Without Date');
    expect(screen.getByRole('button', { name: 'Add due date' })).toBeInTheDocument();

    // Open Edit Task Modal
    fireEvent.click(taskTitleEl);
    expect(await screen.findByText('Edit Task Details')).toBeInTheDocument();

    // Pick a custom date via the date input inside modal
    const customDateInput = screen.getByLabelText('Due date') as HTMLInputElement;
    const futureDate = format(addDays(new Date(), 5), 'yyyy-MM-dd');
    fireEvent.change(customDateInput, { target: { value: futureDate } });
    expect(customDateInput.value).toBe(futureDate);

    // Save changes
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    // Modal closes and task now has Update due date button
    await waitFor(() => {
      expect(screen.queryByText('Edit Task Details')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Update due date' })).toBeInTheDocument();

    // Re-open Edit Task Modal and clear the due date
    fireEvent.click(screen.getByText('Task Without Date'));
    expect(await screen.findByText('Edit Task Details')).toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: 'Clear due date' });
    fireEvent.click(clearBtn);
    expect((screen.getByLabelText('Due date') as HTMLInputElement).value).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      expect(screen.queryByText('Edit Task Details')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Add due date' })).toBeInTheDocument();
  });

  it('normalizes ISO timestamp due dates in Edit Task Modal so date input displays and updates cleanly', async () => {
    const targetDate = format(addDays(new Date(), 3), 'yyyy-MM-dd');
    const tomorrowStr = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    const initialTasks = [
      {
        id: 'task_isodate',
        title: 'Task With ISO Date',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'medium',
        due: `${targetDate}T00:00:00.000Z`,
        starred: false,
        totalFocusSeconds: 0,
        pomodoroCount: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ];
    window.localStorage.setItem('nayra_test_operator_id_tasks', JSON.stringify(initialTasks));

    render(
      <TestWrapper>
        <TasksView />
      </TestWrapper>
    );

    const taskTitleEl = await screen.findByText('Task With ISO Date');
    fireEvent.click(taskTitleEl);
    expect(await screen.findByText('Edit Task Details')).toBeInTheDocument();

    const customDateInput = screen.getByLabelText('Due date') as HTMLInputElement;
    expect(customDateInput.value).toBe(targetDate);

    // Click Tomorrow pill in modal to update date
    const tomorrowBtns = screen.getAllByRole('button', { name: 'Tomorrow' });
    fireEvent.click(tomorrowBtns[tomorrowBtns.length - 1]);
    expect(customDateInput.value).toBe(tomorrowStr);

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      expect(screen.queryByText('Edit Task Details')).not.toBeInTheDocument();
    });
    expect(screen.getAllByText('Tomorrow').length).toBeGreaterThan(1);
  });
});
