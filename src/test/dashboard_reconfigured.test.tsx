import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DashboardView } from '../views/DashboardView';
import { DataProvider } from '../context/DataContext';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { FocusProvider } from '../context/FocusContext';
import { CATrackerProvider } from '../context/CATrackerContext';
import { MemoryRouter } from 'react-router-dom';
import { format, subDays, addDays } from 'date-fns';

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider>
    <AuthProvider>
      <DataProvider>
        <CATrackerProvider>
          <FocusProvider>
            <MemoryRouter initialEntries={['/']}>
              {children}
            </MemoryRouter>
          </FocusProvider>
        </CATrackerProvider>
      </DataProvider>
    </AuthProvider>
  </ThemeProvider>
);

describe('Dashboard Reconfigured Algorithm & Footer Clean-up (v2.19.0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const seedData = (tasks: any[], lists?: any[]) => {
    const defaultLists = lists || [
      { id: 'list_default', title: 'My Tasks', isDefault: true, updatedAt: new Date().toISOString() },
      { id: 'list_work', title: 'Work Projects', isDefault: false, updatedAt: new Date().toISOString() },
    ];
    // Seed for test_operator_id and guest
    window.localStorage.setItem('nayra_test_operator_id_task_lists', JSON.stringify(defaultLists));
    window.localStorage.setItem('nayra_test_operator_id_tasks', JSON.stringify(tasks));
    window.localStorage.setItem('nayra_nayra_guest_user_task_lists', JSON.stringify(defaultLists));
    window.localStorage.setItem('nayra_nayra_guest_user_tasks', JSON.stringify(tasks));
  };

  it('verifies that CA Tracker and SCINT options are removed from the footer of the dashboard', async () => {
    seedData([]);
    render(
      <TestWrapper>
        <DashboardView />
      </TestWrapper>
    );

    // Verify Dashboard header and sections render
    expect(screen.getByText('Command & Execution Center')).toBeInTheDocument();
    expect(screen.getByText("Today's Schedule")).toBeInTheDocument();
    expect(screen.getByText('Top Priority Tasks')).toBeInTheDocument();

    // Verify CA Foundation Exam Tracker & SCInt Semiconductor Diligence launcher cards are NOT in the dashboard
    expect(screen.queryByText('CA Foundation Exam Tracker')).not.toBeInTheDocument();
    expect(screen.queryByText(/4-Paper ICAI syllabus blueprint/i)).not.toBeInTheDocument();
    expect(screen.queryByText('SCInt Semiconductor Diligence')).not.toBeInTheDocument();
    expect(screen.queryByText(/34-Node techno-economic venture blueprints/i)).not.toBeInTheDocument();
  });

  it('only shows tasks from user "My Tasks" list, ignoring tasks from other lists', async () => {
    const tasks = [
      {
        id: 'task_my_1',
        title: 'Task In My Tasks List',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'high',
      },
      {
        id: 'task_work_1',
        title: 'Task In Work List',
        taskListId: 'list_work',
        taskListName: 'Work Projects',
        status: 'needsAction',
        priority: 'high',
      },
    ];

    seedData(tasks);
    render(
      <TestWrapper>
        <DashboardView />
      </TestWrapper>
    );

    expect(await screen.findByText('Task In My Tasks List')).toBeInTheDocument();
    expect(screen.queryByText('Task In Work List')).not.toBeInTheDocument();
  });

  it('orders missed tasks first, then today tasks, and then unscheduled tasks underneath', async () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const pastDateStr = format(subDays(new Date(), 2), 'yyyy-MM-dd');
    const futureDateStr = format(addDays(new Date(), 3), 'yyyy-MM-dd');

    const tasks = [
      {
        id: 'task_unscheduled',
        title: 'Unscheduled General Task',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'medium',
      },
      {
        id: 'task_today',
        title: 'Due Today Task',
        taskListId: 'list_default',
        due: todayStr,
        status: 'needsAction',
        priority: 'medium',
      },
      {
        id: 'task_missed',
        title: 'Critical Missed Task',
        taskListId: 'list_default',
        due: pastDateStr,
        status: 'needsAction',
        priority: 'high',
      },
      {
        id: 'task_future',
        title: 'Upcoming Next Week Task',
        taskListId: 'list_default',
        due: futureDateStr,
        status: 'needsAction',
        priority: 'high',
      },
    ];

    seedData(tasks);
    render(
      <TestWrapper>
        <DashboardView />
      </TestWrapper>
    );

    // Verify active tasks are present
    expect(await screen.findByText('Critical Missed Task')).toBeInTheDocument();
    expect(screen.getByText('Due Today Task')).toBeInTheDocument();
    expect(screen.getByText('Unscheduled General Task')).toBeInTheDocument();

    // Verify future task is excluded from top priority widget
    expect(screen.queryByText('Upcoming Next Week Task')).not.toBeInTheDocument();

    // Verify badges/indicators
    expect(screen.getByText(/Missed • Due/i)).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Unscheduled')).toBeInTheDocument();
    expect(screen.getByText('1 Missed')).toBeInTheDocument();

    // Verify visual order in the DOM
    const taskTitles = screen.getAllByText(/Critical Missed Task|Due Today Task|Unscheduled General Task/);
    expect(taskTitles[0]).toHaveTextContent('Critical Missed Task');
    expect(taskTitles[1]).toHaveTextContent('Due Today Task');
    expect(taskTitles[2]).toHaveTextContent('Unscheduled General Task');
  });

  it('excludes completed and archived tasks from Top Priority Tasks', async () => {
    const tasks = [
      {
        id: 'task_active',
        title: 'Active Task For Today',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'medium',
      },
      {
        id: 'task_completed',
        title: 'Already Completed Task',
        taskListId: 'list_default',
        status: 'completed',
        completed: true,
        priority: 'high',
      },
      {
        id: 'task_archived',
        title: 'Archived Task',
        taskListId: 'list_default',
        status: 'needsAction',
        archived: true,
        priority: 'high',
      },
    ];

    seedData(tasks);
    render(
      <TestWrapper>
        <DashboardView />
      </TestWrapper>
    );

    expect(await screen.findByText('Active Task For Today')).toBeInTheDocument();
    expect(screen.queryByText('Already Completed Task')).not.toBeInTheDocument();
    expect(screen.queryByText('Archived Task')).not.toBeInTheDocument();
  });

  it('allows completing a task directly from the dashboard checkbox', async () => {
    const tasks = [
      {
        id: 'task_to_finish',
        title: 'Finish Me From Dashboard',
        taskListId: 'list_default',
        status: 'needsAction',
        priority: 'medium',
      },
    ];

    seedData(tasks);
    render(
      <TestWrapper>
        <DashboardView />
      </TestWrapper>
    );

    expect(await screen.findByText('Finish Me From Dashboard')).toBeInTheDocument();

    const completeBtn = screen.getByLabelText('Mark "Finish Me From Dashboard" as complete');
    expect(completeBtn).toBeInTheDocument();
    fireEvent.click(completeBtn);

    // After completion, the task is marked completed and the empty state is displayed
    await waitFor(() => {
      expect(screen.getByText('All priority tasks completed. Good work!')).toBeInTheDocument();
    });
  });
});
