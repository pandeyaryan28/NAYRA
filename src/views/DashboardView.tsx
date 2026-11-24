import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckSquare,
  Clock,
  Flame,
  UtensilsCrossed,
  ArrowRight,
  Play,
  AlertCircle,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { useFocus } from '@/context/FocusContext';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { HStack, VStack, Spacer } from '@/components/swiftui/SwiftUIStack';
import { SwiftUIGauge, RingData } from '@/components/swiftui/SwiftUIGauge';
import {
  formatTimeRange,
  formatSecondsToHoursMinutes,
  getTodayDateString,
  formatGoogleTasksDue,
} from '@/lib/utils';
import { isTaskInList } from '@/views/TasksView';
import { isPast, isToday, parseISO } from 'date-fns';
import { TaskItem, TaskPriority } from '@/types';

export const DashboardView: React.FC = () => {
  const navigate = useNavigate();
  const {
    events,
    tasks,
    taskLists,
    habits,
    calorieEntries,
    settings,
    toggleTaskComplete,
    focusStats,
    toggleHabitDate,
  } = useData();
  const { timerState, remainingSeconds, startTimer, selectTask } = useFocus();

  const todayStr = getTodayDateString();

  // Filter today's items
  const todayEvents = events
    .filter((e) => e.start.startsWith(todayStr))
    .sort((a, b) => a.start.localeCompare(b.start));

  // Resolve user's primary "My Tasks" default list
  const defaultList = useMemo(() => {
    return (
      taskLists.find(
        (l) => l.isDefault || l.id === 'list_default' || (l.title || '').trim().toLowerCase() === 'my tasks'
      ) || taskLists[0]
    );
  }, [taskLists]);

  // Priority tasks: strictly from user's "My Tasks" list and active (uncompleted, unarchived)
  const activeMyTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status === 'completed' || t.completed || t.archived) return false;
      if (defaultList) {
        return isTaskInList(t, defaultList, taskLists);
      }
      return (
        !t.taskListId ||
        t.taskListId === 'list_default' ||
        t.taskListId === '@default' ||
        (t.taskListName || '').trim().toLowerCase() === 'my tasks'
      );
    });
  }, [tasks, defaultList, taskLists]);

  // Helper functions for task categorization
  const isMissedTask = (t: TaskItem): boolean => {
    if (!t.due || t.due.trim() === '') return false;
    try {
      const parsed = parseISO(t.due);
      if (isNaN(parsed.getTime())) return false;
      return isPast(parsed) && !isToday(parsed);
    } catch {
      return false;
    }
  };

  const isTodayTask = (t: TaskItem): boolean => {
    if (!t.due || t.due.trim() === '') return false;
    try {
      const parsed = parseISO(t.due);
      if (isNaN(parsed.getTime())) return false;
      return isToday(parsed);
    } catch {
      return false;
    }
  };

  const isUnscheduledTask = (t: TaskItem): boolean => {
    if (!t.due || t.due.trim() === '') return true;
    try {
      const parsed = parseISO(t.due);
      return isNaN(parsed.getTime());
    } catch {
      return true;
    }
  };

  const priorityWeight: Record<TaskPriority, number> = {
    high: 3,
    medium: 2,
    low: 1,
  };

  // Reconfigured Dashboard Algorithm:
  // 1. Only tasks from the user's "My Tasks" list
  // 2. Firstly show missed (past due) tasks
  // 3. Then show today's tasks and unscheduled tasks underneath
  const priorityTasks = useMemo(() => {
    const missed: TaskItem[] = [];
    const todayItems: TaskItem[] = [];
    const unscheduled: TaskItem[] = [];

    activeMyTasks.forEach((t) => {
      if (isMissedTask(t)) {
        missed.push(t);
      } else if (isTodayTask(t)) {
        todayItems.push(t);
      } else if (isUnscheduledTask(t)) {
        unscheduled.push(t);
      }
      // Future scheduled tasks are excluded from the immediate top priority action widget
    });

    // Missed tasks: high priority first, then oldest overdue first (most critical), then title
    const sortedMissed = [...missed].sort((a, b) => {
      const pDiff = (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2);
      if (pDiff !== 0) return pDiff;
      const dueA = a.due || '';
      const dueB = b.due || '';
      const dDiff = dueA.localeCompare(dueB);
      if (dDiff !== 0) return dDiff;
      return (a.title || '').localeCompare(b.title || '');
    });

    // Today's tasks: high priority first, then title
    const sortedToday = [...todayItems].sort((a, b) => {
      const pDiff = (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2);
      if (pDiff !== 0) return pDiff;
      return (a.title || '').localeCompare(b.title || '');
    });

    // Unscheduled tasks: high priority first, then title
    const sortedUnscheduled = [...unscheduled].sort((a, b) => {
      const pDiff = (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2);
      if (pDiff !== 0) return pDiff;
      return (a.title || '').localeCompare(b.title || '');
    });

    return [...sortedMissed, ...sortedToday, ...sortedUnscheduled];
  }, [activeMyTasks]);

  const missedCount = useMemo(() => {
    return priorityTasks.filter(isMissedTask).length;
  }, [priorityTasks]);

  const todayHabits = habits.slice(0, 4);

  // Calorie calculations
  const todayCalories = calorieEntries
    .filter((c) => c.date === todayStr)
    .reduce((acc, c) => acc + c.calories, 0);
  const todayProtein = calorieEntries
    .filter((c) => c.date === todayStr)
    .reduce((acc, c) => acc + c.proteinGrams, 0);
  const todayCarbs = calorieEntries
    .filter((c) => c.date === todayStr)
    .reduce((acc, c) => acc + c.carbsGrams, 0);
  const todayFat = calorieEntries
    .filter((c) => c.date === todayStr)
    .reduce((acc, c) => acc + c.fatGrams, 0);

  const remainingCalories = Math.max(0, settings.dailyCalorieTarget - todayCalories);
  const caloriePercentage = Math.min(100, Math.round((todayCalories / settings.dailyCalorieTarget) * 100));

  // Apple Health concentric activity rings data
  const activityRings: RingData[] = [
    { label: 'Calories', current: todayCalories, target: settings.dailyCalorieTarget, color: '#ef4444' },
    { label: 'Protein', current: todayProtein, target: settings.proteinTargetGrams, color: '#3b82f6' },
    { label: 'Carbs', current: todayCarbs, target: settings.carbsTargetGrams, color: '#f59e0b' },
    { label: 'Fat', current: todayFat, target: settings.fatTargetGrams, color: '#10b981' },
  ];

  const handleStartTaskFocus = (task: any) => {
    selectTask(task);
    navigate('/focus');
  };

  return (
    <div className="p-3.5 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6 sm:space-y-8 select-none">
      {/* Top Banner / Hero Command Tile (visionOS Bento Hero) */}
      <div className="p-4 sm:p-6 rounded-2xl apple-card-surface liquid-glass-card liquid-glass-interactive backdrop-blur-2xl border border-white/80 dark:border-white/10 bg-white/75 dark:bg-zinc-900/75 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6 card-enter interactive-card">
        <VStack alignment="leading" spacing={1}>
          <HStack spacing={2}>
            <span className="text-xs font-mono font-medium text-zinc-500 uppercase tracking-wider">
              Productivity State
            </span>
            <Badge variant={timerState === 'running' ? 'success' : 'default'}>
              {timerState === 'running' ? 'Focus Active' : 'System Ready'}
            </Badge>
          </HStack>
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {timerState === 'running'
              ? `Deep Focus Session in Progress (${Math.floor(remainingSeconds / 60)}m left)`
              : 'Command & Execution Center'}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xl">
            Today: {focusStats.todayPomodoroCount} Pomodoro{focusStats.todayPomodoroCount === 1 ? '' : 's'} completed ({formatSecondsToHoursMinutes(focusStats.todayFocusSeconds)} focus time). {focusStats.streakDays > 0 ? `${focusStats.streakDays}-day active streak.` : 'Ready to start your focus streak.'}
          </p>
        </VStack>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto shrink-0">
          {timerState !== 'running' ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                navigate('/focus');
                startTimer();
              }}
              className="gap-2 w-full sm:w-auto min-h-[44px] justify-center transition-transform active:scale-95 swiftui-press"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Focus Session</span>
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="md"
              onClick={() => navigate('/focus')}
              className="gap-2 w-full sm:w-auto min-h-[44px] justify-center transition-transform active:scale-95 swiftui-press"
            >
              <Clock className="h-4 w-4" />
              <span>Open Focus Lab</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="md"
            onClick={() => navigate('/assistant')}
            className="w-full sm:w-auto min-h-[44px] justify-center transition-transform active:scale-95 swiftui-press"
          >
            Ask Assistant
          </Button>
        </div>
      </div>

      {/* Grid: Calendar + Priority Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule (Apple Calendar Style) */}
        <div className="rounded-2xl apple-card-surface liquid-glass-card liquid-glass-interactive backdrop-blur-2xl border border-white/80 dark:border-white/10 bg-white/75 dark:bg-zinc-900/75 p-5 space-y-4 card-enter stagger-1 interactive-card">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <HStack spacing={2}>
              <Calendar className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Today's Schedule
              </h3>
              <span className="text-xs text-zinc-400 font-mono">({todayEvents.length})</span>
            </HStack>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/calendar')}
              className="text-xs text-zinc-500 gap-1"
            >
              View Calendar <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-2.5">
            {todayEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                No events scheduled for today.
              </div>
            ) : (
              todayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between p-3 rounded-xl border border-black/[0.05] dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/80 dark:hover:bg-white/[0.07] transition-all duration-150 swiftui-press shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 block">
                      {ev.title}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      {formatTimeRange(ev.start, ev.end, ev.allDay)}
                      {ev.location && ` • ${ev.location}`}
                    </span>
                  </div>
                  <Badge variant="outline">{ev.allDay ? 'All Day' : 'Google Cal'}</Badge>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Priority Tasks (Apple Reminders Style) */}
        <div className="rounded-2xl apple-card-surface liquid-glass-card liquid-glass-interactive backdrop-blur-2xl border border-white/80 dark:border-white/10 bg-white/75 dark:bg-zinc-900/75 p-5 space-y-4 card-enter stagger-2 interactive-card">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <HStack spacing={2}>
              <CheckSquare className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Top Priority Tasks
              </h3>
              <span className="text-xs text-zinc-400 font-mono">({priorityTasks.length})</span>
              {missedCount > 0 && (
                <Badge variant="danger" className="text-[10px] px-1.5 py-0 font-medium">
                  {missedCount} Missed
                </Badge>
              )}
            </HStack>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/tasks')}
              className="text-xs text-zinc-500 gap-1 transition-transform active:scale-95 swiftui-press"
            >
              All Tasks <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
            {priorityTasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                All priority tasks completed. Good work!
              </div>
            ) : (
              priorityTasks.map((t) => {
                const isMissed = isMissedTask(t);
                const isDueTodayItem = isTodayTask(t);

                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border backdrop-blur-md transition-all duration-150 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${
                      isMissed
                        ? 'border-rose-200/60 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/20 hover:bg-rose-50/60 dark:hover:bg-rose-950/30'
                        : 'border-black/[0.05] dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] hover:bg-white/80 dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex items-center justify-center min-w-[44px] min-h-[44px] shrink-0 -m-2">
                        <button
                          type="button"
                          onClick={() => toggleTaskComplete(t.id)}
                          className="apple-checkbox rounded-[999px] shrink-0 task-checkbox-pop"
                          aria-label={`Mark "${t.title}" as complete`}
                        />
                      </div>
                      <div className="truncate">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 block truncate">
                            {t.title}
                          </span>
                          {t.priority === 'high' && (
                            <span className="text-[10px] font-semibold text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded shrink-0">
                              High
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {isMissed ? (
                            <span className="text-[10px] text-rose-500 dark:text-rose-400 font-medium font-mono flex items-center gap-1">
                              <AlertCircle className="h-3 w-3 shrink-0" />
                              Missed • Due {formatGoogleTasksDue(t.due!)}
                            </span>
                          ) : isDueTodayItem ? (
                            <span className="text-[10px] text-blue-500 dark:text-blue-400 font-medium font-mono flex items-center gap-1">
                              <Calendar className="h-3 w-3 shrink-0" />
                              Today
                            </span>
                          ) : (
                            <span className="text-[10px] text-zinc-400 font-mono">
                              Unscheduled
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleStartTaskFocus(t)}
                        className="min-h-[44px] text-xs px-2.5 text-zinc-600 dark:text-zinc-300 gap-1.5 transition-transform active:scale-95 swiftui-press flex items-center"
                        title="Start Focus Session on this task"
                      >
                        <Clock className="h-3.5 w-3.5" /> <span>Focus</span>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Habits + Calories Activity Rings Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Habit Trackers */}
        <div className="rounded-2xl apple-card-surface liquid-glass-card liquid-glass-interactive backdrop-blur-2xl border border-white/80 dark:border-white/10 bg-white/75 dark:bg-zinc-900/75 p-5 space-y-4 card-enter stagger-3 interactive-card">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <HStack spacing={2}>
              <Flame className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Daily Habit Consistency
              </h3>
            </HStack>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/habits')}
              className="min-h-[44px] text-xs text-zinc-500 gap-1 transition-transform active:scale-95 swiftui-press flex items-center"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-2">
            {todayHabits.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                No active habits yet. Add your daily habits in Habits.
              </div>
            ) : (
              todayHabits.map((h) => {
                const isDone = Boolean(h.completions[todayStr]);
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-black/[0.05] dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/80 dark:hover:bg-white/[0.07] transition-all duration-150 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <div className="space-y-0.5 truncate mr-2">
                      <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 block truncate">
                        {h.title}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        Streak: {h.currentStreak} days (Best: {h.bestStreak})
                      </span>
                    </div>
                    <Button
                      variant={isDone ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => toggleHabitDate(h.id, todayStr)}
                      className="min-h-[44px] text-xs px-3 transition-transform active:scale-95 swiftui-press flex items-center justify-center"
                    >
                      {isDone ? 'Completed' : 'Mark Done'}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Nutrition Activity Rings (Apple Health Concentric Rings) */}
        <div className="rounded-2xl apple-card-surface liquid-glass-card liquid-glass-interactive backdrop-blur-2xl border border-white/80 dark:border-white/10 bg-white/75 dark:bg-zinc-900/75 p-5 space-y-4 card-enter stagger-4 interactive-card">
          <div className="flex items-center justify-between pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <HStack spacing={2}>
              <UtensilsCrossed className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Daily Nutrition Gauge
              </h3>
            </HStack>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/calories')}
              className="min-h-[44px] text-xs text-zinc-500 gap-1 transition-transform active:scale-95 swiftui-press flex items-center"
            >
              Log Meals <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Concentric Apple Health Rings (Responsive Scaled) */}
            <div className="shrink-0 mx-auto sm:mx-0">
              <SwiftUIGauge
                rings={activityRings}
                size={140}
                strokeWidth={10}
                ringGap={3}
                centerContent={
                  <div className="text-center font-mono">
                    <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                      {caloriePercentage}%
                    </span>
                    <span className="text-[9px] text-zinc-400 block -mt-0.5 uppercase tracking-wider">
                      Target
                    </span>
                  </div>
                }
              />
            </div>

            {/* Macro Stats */}
            <div className="flex-1 w-full space-y-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
                    {todayCalories}
                  </span>
                  <span className="text-xs text-zinc-400 font-mono"> / {settings.dailyCalorieTarget} kcal</span>
                </div>
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  {remainingCalories} kcal remaining
                </span>
              </div>

              {/* Progress Bar */}
              <div className="h-2 w-full bg-black/[0.06] dark:bg-white/[0.08] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-zinc-900 dark:bg-zinc-100 progress-bar-animated"
                  style={{ width: `${caloriePercentage}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono text-xs">
                <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] backdrop-blur-md shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <span className="text-[10px] text-blue-500 dark:text-blue-400 block uppercase font-semibold">Protein</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {todayProtein}g
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] backdrop-blur-md shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <span className="text-[10px] text-amber-500 dark:text-amber-400 block uppercase font-semibold">Carbs</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {todayCarbs}g
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] backdrop-blur-md shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <span className="text-[10px] text-emerald-500 dark:text-emerald-400 block uppercase font-semibold">Fat</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {todayFat}g
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
