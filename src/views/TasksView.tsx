import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Check,
  Plus,
  Clock,
  Trash2,
  Calendar as CalendarIcon,
  ListPlus,
  ChevronRight,
  ChevronDown,
  CheckSquare,
  ArrowUpDown,
  X,
  Archive,
  RotateCcw,
  RefreshCw,
  Search,
  ListTodo,
  AlertCircle,
  Layers,
  Star,
  Tag,
  Hash,
  SlidersHorizontal,
  Folder,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { useFocus } from '@/context/FocusContext';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/Select';
import { Badge } from '@/components/common/Badge';
import { TaskItem, TaskPriority, TaskList } from '@/types';
import { formatSecondsToHoursMinutes, formatGoogleTasksDue, safeLocalStorageGet, safeLocalStorageSet } from '@/lib/utils';
import { extractHashtags, cleanTitleWithHashtags, mergeTags, normalizeTag, getEffectiveTaskTags, areTagsSimilar } from '@/lib/tagUtils';
import { isToday, isPast, isTomorrow, isThisWeek, parseISO, format, addDays, isAfter, startOfDay } from 'date-fns';
import { HStack, VStack, Spacer, Divider } from '@/components/swiftui/SwiftUIStack';

export function isTaskInList(task: TaskItem, list: TaskList, allLists?: TaskList[]): boolean {
  if (!task || !list) return false;

  const isListDefault =
    list.isDefault ||
    list.id === 'list_default' ||
    (list.title || '').trim().toLowerCase() === 'my tasks';

  const taskListTitle = (task.taskListName || '').trim().toLowerCase();
  const targetListTitle = (list.title || '').trim().toLowerCase();

  // Helper: check if task explicitly matches a list by exact ID or Google Task List ID
  const matchesListById = (t: TaskItem, l: TaskList): boolean => {
    if (!t.taskListId) return false;
    if (t.taskListId === l.id) return true;
    if (l.googleTaskListId && l.googleTaskListId !== '@default' && l.googleTaskListId !== 'list_default') {
      if (
        t.taskListId === l.googleTaskListId ||
        t.taskListId === `gtl_${l.googleTaskListId}` ||
        t.taskListId.replace('gtl_', '') === l.googleTaskListId
      ) {
        return true;
      }
    }
    return false;
  };

  // 1. Direct ID match on custom list: absolute precedence
  const isCustomList = !isListDefault;
  if (isCustomList && matchesListById(task, list)) {
    return true;
  }

  // 2. If the task's taskListId belongs to another custom list, it CANNOT belong to this list
  if (allLists && allLists.length > 0) {
    const belongsToAnotherCustomList = allLists.some(
      (other) =>
        other.id !== list.id &&
        !(other.isDefault || other.id === 'list_default' || (other.title || '').trim().toLowerCase() === 'my tasks') &&
        matchesListById(task, other)
    );
    if (belongsToAnotherCustomList) {
      return false;
    }
  }

  // 3. Fallback: If task carries a taskListName naming a known custom list (e.g. recovering corrupted list_default tasks)
  if (taskListTitle && taskListTitle !== 'my tasks') {
    if (allLists && allLists.some((other) => (other.title || '').trim().toLowerCase() === taskListTitle)) {
      return targetListTitle === taskListTitle;
    }
  }

  // 4. Default list resolution
  if (isListDefault) {
    if (!task.taskListId || task.taskListId === 'list_default' || task.taskListId === '@default') {
      return true;
    }
    if (matchesListById(task, list)) {
      return true;
    }
  }

  return false;
}

export const TasksView: React.FC = () => {
  const navigate = useNavigate();
  const {
    tasks,
    taskLists,
    activeTaskListId,
    setActiveTaskListId,
    createTask,
    updateTask,
    toggleTaskComplete,
    archiveTask,
    unarchiveTask,
    archiveCompletedTasks,
    clearArchivedTasks,
    deleteTask,
    createTaskList,
    deleteTaskList,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    isSyncing,
    syncWithGoogle,
    reconnectAndSync,
    isGoogleTokenExpired,
    lastSyncTime,
    focusSessions,
    fetchCompletedTasksFromCloud,
  } = useData();

  const { user } = useAuth();
  const [isLoadingCloudCompleted, setIsLoadingCloudCompleted] = useState(false);

  const { selectTask, selectTasks, startTimer, setSessionTags, setSessionIntention } = useFocus();
  const location = useLocation();
  const quickInputRef = useRef<HTMLInputElement>(null);
  const todayBtnRef = useRef<HTMLButtonElement>(null);
  const tomorrowBtnRef = useRef<HTMLButtonElement>(null);
  const calendarBtnRef = useRef<HTMLButtonElement>(null);
  const datePickerInputRef = useRef<HTMLInputElement>(null);
  const editDatePickerRef = useRef<HTMLInputElement>(null);
  const inlineDateInputRef = useRef<HTMLInputElement>(null);
  const [inlineDateTaskId, setInlineDateTaskId] = useState<string | null>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const isSubmittingTaskRef = useRef<boolean>(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const todayDateStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
  const tomorrowDateStr = useMemo(() => format(addDays(new Date(), 1), 'yyyy-MM-dd'), []);

  useEffect(() => {
    const handleFocusEvent = () => {
      quickInputRef.current?.focus();
    };
    window.addEventListener('nayra-focus-task-input', handleFocusEvent);
    if (location.search.includes('create=true')) {
      setTimeout(() => {
        quickInputRef.current?.focus();
      }, 100);
    }
    return () => {
      window.removeEventListener('nayra-focus-task-input', handleFocusEvent);
    };
  }, [location.search]);

  const toggleStar = (task: TaskItem) => {
    updateTask(task.id, { starred: !task.starred });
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

  // Filters & State
  const [filterMode, setFilterMode] = useState<'active' | 'archived' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'order' | 'due' | 'priority' | 'title'>('order');
  const [groupBy, setGroupBy] = useState<'status' | 'due' | 'priority' | 'none'>(() => {
    return safeLocalStorageGet<'status' | 'due' | 'priority' | 'none'>('nayra_tasks_group_by', 'due');
  });

  const handleSetGroupBy = (val: 'status' | 'due' | 'priority' | 'none') => {
    setGroupBy(val);
    safeLocalStorageSet('nayra_tasks_group_by', val);
  };

  const [densityMode, setDensityMode] = useState<'compact' | 'comfortable' | 'board'>(() => {
    return safeLocalStorageGet<'compact' | 'comfortable' | 'board'>('nayra_tasks_density_mode', 'compact');
  });

  const handleSetDensityMode = (mode: 'compact' | 'comfortable' | 'board') => {
    setDensityMode(mode);
    safeLocalStorageSet('nayra_tasks_density_mode', mode);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickDueDate, setQuickDueDate] = useState('');
  const [isNewListModalOpen, setIsNewListModalOpen] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);

  // Collapsible sections - Completed tasks default to collapsed until opened
  const [isCompletedSectionOpen, setIsCompletedSectionOpen] = useState(() =>
    safeLocalStorageGet<boolean>('nayra_tasks_completed_open', false)
  );
  const [isArchivedSectionOpen, setIsArchivedSectionOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const toggleCompletedSection = () => {
    setIsCompletedSectionOpen((prev) => {
      const next = !prev;
      safeLocalStorageSet('nayra_tasks_completed_open', next);
      return next;
    });
  };

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  // Subtask UI state
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(new Set());
  const [inlineSubtaskInput, setInlineSubtaskInput] = useState<Record<string, string>>({});
  const [modalNewSubtask, setModalNewSubtask] = useState('');

  // Tag filter & Multi-task focus selection state
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [focusSelection, setFocusSelection] = useState<Set<string>>(new Set());

  // Edit Task Modal State
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editStarred, setEditStarred] = useState(false);
  const [editTags, setEditTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');

  const currentEditingTask = useMemo(() => {
    return editingTask ? tasks.find((t) => t.id === editingTask.id) || editingTask : null;
  }, [editingTask, tasks]);

  // All unique tags extracted across all tasks with count
  const allUniqueTags = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (!t) return;
      const uniqueTaskTags = new Set(getEffectiveTaskTags(t));
      uniqueTaskTags.forEach((lower) => {
        if (lower) {
          map.set(lower, (map.get(lower) || 0) + 1);
        }
      });
    });
    return Array.from(map.entries()).sort((a, b) => {
      const diff = b[1] - a[1];
      return diff !== 0 ? diff : a[0].localeCompare(b[0]);
    });
  }, [tasks]);

  // Focus time map per tag across tasks and autonomous focus blocks
  const tagFocusTimeMap = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (!t) return;
      const effectiveTags = getEffectiveTaskTags(t);
      const sec = t.totalFocusSeconds || 0;
      effectiveTags.forEach((tg) => {
        const norm = normalizeTag(tg);
        if (norm) {
          map.set(norm, (map.get(norm) || 0) + sec);
        }
      });
    });
    (focusSessions || []).forEach((s) => {
      if (s.mode !== 'focus') return;
      const hasLinkedTasks = (s.taskIds && s.taskIds.length > 0) || Boolean(s.taskId);
      if (!hasLinkedTasks && Array.isArray(s.tags)) {
        s.tags.forEach((tg) => {
          const norm = normalizeTag(tg);
          if (norm) {
            map.set(norm, (map.get(norm) || 0) + (s.durationSeconds || 0));
          }
        });
      }
    });
    return map;
  }, [tasks, focusSessions]);

  const toggleFocusSelect = (taskId: string) => {
    setFocusSelection((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const handleStartMultiTaskFocus = () => {
    const selectedTasksList = tasks.filter((t) => focusSelection.has(t.id));
    if (selectedTasksList.length === 0) return;
    selectTasks(selectedTasksList);
    startTimer();
    navigate('/focus');
  };

  // Deduplicated task lists
  // Deduplicated task lists (guaranteeing My Tasks is placed first at the top)
  const uniqueTaskLists = useMemo(() => {
    const seenGtl = new Set<string>();
    const seenTitles = new Set<string>();
    const res: TaskList[] = [];

    // Find default "My Tasks" list first
    const defaultList =
      taskLists.find(
        (l) =>
          (l.title || '').trim().toLowerCase() === 'my tasks' ||
          l.id === 'list_default' ||
          l.googleTaskListId === '@default'
      ) ||
      taskLists.find(
        (l) => l.isDefault && (l.title || '').trim().toLowerCase() === 'my tasks'
      );
    if (defaultList) {
      res.push({
        ...defaultList,
        id: defaultList.id || 'list_default',
        title: defaultList.title || 'My Tasks',
        isDefault: true,
      });
      seenTitles.add('my tasks');
      if (defaultList.googleTaskListId && defaultList.googleTaskListId !== '@default') {
        seenGtl.add(defaultList.googleTaskListId);
      }
    }

    for (const list of taskLists) {
      const norm = (list.title || '').trim().toLowerCase();
      if (norm === 'my tasks' || list.id === 'list_default' || list.googleTaskListId === '@default') {
        continue;
      }
      if (list.googleTaskListId && seenGtl.has(list.googleTaskListId)) continue;
      if (res.some((r) => r.id === list.id)) continue;
      if (!list.googleTaskListId && seenTitles.has(norm)) continue;

      if (list.googleTaskListId) seenGtl.add(list.googleTaskListId);
      seenTitles.add(norm);
      res.push({
        ...list,
        isDefault: false,
      });
    }

    // If no default list existed, prepend a synthetic My Tasks
    if (!res.some((l) => l.isDefault)) {
      res.unshift({
        id: 'list_default',
        googleTaskListId: '@default',
        title: 'My Tasks',
        isDefault: true,
        updatedAt: new Date().toISOString(),
      });
    }

    return res;
  }, [taskLists]);

  // Active list lookup
  const activeList = useMemo(() => {
    if (
      activeTaskListId === 'all' ||
      activeTaskListId === 'archived_view' ||
      activeTaskListId === 'starred' ||
      activeTaskListId === 'today' ||
      activeTaskListId === 'upcoming'
    )
      return null;

    const matched =
      uniqueTaskLists.find((l) => l.id === activeTaskListId) ||
      uniqueTaskLists.find(
        (l) => l.googleTaskListId && (activeTaskListId === l.googleTaskListId || activeTaskListId === `gtl_${l.googleTaskListId}`)
      );

    if (matched) return matched;

    // Only default to My Tasks if activeTaskListId specifically points to default or is empty
    if (!activeTaskListId || activeTaskListId === 'list_default' || activeTaskListId === '@default') {
      return uniqueTaskLists.find((l) => l.isDefault) || uniqueTaskLists[0] || null;
    }

    return null;
  }, [uniqueTaskLists, activeTaskListId]);

  // Total count of starred active tasks
  const totalStarredCount = useMemo(() => {
    return tasks.filter((t) => !t.archived && t.status !== 'completed' && !t.completed && Boolean(t.starred)).length;
  }, [tasks]);

  // In Apple Reminders, Today includes active tasks due today AND overdue/past tasks
  const todayTasksCount = useMemo(() => {
    return tasks.filter((t) => {
      if (t.archived || t.status === 'completed' || t.completed || !t.due) return false;
      try {
        const parsed = parseISO(t.due);
        return !isAfter(startOfDay(parsed), startOfDay(new Date()));
      } catch {
        return false;
      }
    }).length;
  }, [tasks]);

  // Scheduled / Upcoming tasks (tomorrow and future)
  const upcomingTasksCount = useMemo(() => {
    return tasks.filter((t) => {
      if (t.archived || t.status === 'completed' || t.completed || !t.due) return false;
      try {
        const parsed = parseISO(t.due);
        return isAfter(startOfDay(parsed), startOfDay(new Date()));
      } catch {
        return false;
      }
    }).length;
  }, [tasks]);

  // Tasks belonging to active scope
  const scopedTasks = useMemo(() => {
    if (activeTaskListId === 'all' || activeTaskListId === 'archived_view') {
      return tasks;
    }
    if (activeTaskListId === 'starred') {
      return tasks.filter((t) => Boolean(t.starred));
    }
    if (activeTaskListId === 'today') {
      return tasks.filter((t) => {
        if (!t.due) return false;
        try {
          const parsed = parseISO(t.due);
          return !isAfter(startOfDay(parsed), startOfDay(new Date()));
        } catch {
          return false;
        }
      });
    }
    if (activeTaskListId === 'upcoming') {
      return tasks.filter((t) => {
        if (!t.due) return false;
        try {
          const parsed = parseISO(t.due);
          return isAfter(startOfDay(parsed), startOfDay(new Date()));
        } catch {
          return false;
        }
      });
    }

    const targetList =
      activeList ||
      uniqueTaskLists.find((l) => l.id === activeTaskListId) ||
      uniqueTaskLists.find(
        (l) => l.googleTaskListId && (activeTaskListId === l.googleTaskListId || activeTaskListId === `gtl_${l.googleTaskListId}`)
      );

    if (!targetList) {
      if (!activeTaskListId || activeTaskListId === 'list_default' || activeTaskListId === '@default') {
        const def = uniqueTaskLists.find((l) => l.isDefault) || uniqueTaskLists[0];
        if (!def) return tasks;
        return tasks.filter((t) => isTaskInList(t, def, uniqueTaskLists));
      }
      return tasks.filter((t) => {
        if (t.taskListId === activeTaskListId) return true;
        if (activeTaskListId.startsWith('gtl_') && t.taskListId === activeTaskListId.replace('gtl_', '')) return true;
        if (!activeTaskListId.startsWith('gtl_') && t.taskListId === `gtl_${activeTaskListId}`) return true;
        return false;
      });
    }

    return tasks.filter((t) => isTaskInList(t, targetList, uniqueTaskLists));
  }, [tasks, activeTaskListId, activeList, uniqueTaskLists]);

  // Active (unarchived, not completed) tasks in scope
  const activeScopedTasks = useMemo(() => {
    return scopedTasks.filter((t) => !t.archived && t.status !== 'completed' && !t.completed);
  }, [scopedTasks]);

  // Completed but unarchived tasks in scope
  const completedScopedTasks = useMemo(() => {
    return scopedTasks.filter((t) => !t.archived && (t.status === 'completed' || Boolean(t.completed)));
  }, [scopedTasks]);

  // Archived tasks in scope
  const archivedScopedTasks = useMemo(() => {
    return scopedTasks.filter((t) => Boolean(t.archived));
  }, [scopedTasks]);

  // Completed tasks in scope that haven't been marked archived
  const completedUnarchivedCount = useMemo(() => {
    return completedScopedTasks.length;
  }, [completedScopedTasks]);

  // Helper to get total unarchived tasks across all lists
  const totalActiveTasksCount = useMemo(() => {
    return tasks.filter((t) => !t.archived && t.status !== 'completed' && !t.completed).length;
  }, [tasks]);

  // Helper to get total archived tasks across all lists
  const totalArchivedTasksCount = useMemo(() => {
    return tasks.filter((t) => Boolean(t.archived)).length;
  }, [tasks]);

  // Filter & sort tasks for main list display
  const displayedTasks = useMemo(() => {
    let result = scopedTasks;

    if (activeTaskListId === 'archived_view') {
      result = result.filter((t) => Boolean(t.archived));
    } else if (filterMode === 'active') {
      result = result.filter((t) => !t.archived && t.status !== 'completed' && !t.completed);
    } else if (filterMode === 'archived') {
      result = result.filter((t) => Boolean(t.archived));
    }

    if (selectedTag) {
      const lowerTag = selectedTag.toLowerCase();
      result = result.filter((t) => {
        const effTags = getEffectiveTaskTags(t);
        return effTags.some((tg) => areTagsSimilar(tg, lowerTag));
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          ((t.title || '').toLowerCase().includes(q)) ||
          ((t.notes || '').toLowerCase().includes(q)) ||
          getEffectiveTaskTags(t).some((tg) => tg.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'due') {
      result = [...result].sort((a, b) => {
        if (!a.due) return 1;
        if (!b.due) return -1;
        return (a.due || '').localeCompare(b.due || '');
      });
    } else if (sortBy === 'priority') {
      const priorityWeight: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };
      result = [...result].sort((a, b) => (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2));
    } else if (sortBy === 'title') {
      result = [...result].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    return result;
  }, [scopedTasks, activeTaskListId, filterMode, searchQuery, sortBy, selectedTag]);

  interface TaskGroup {
    id: string;
    title: string;
    icon: React.ReactNode;
    accentClass: string;
    tasks: TaskItem[];
  }

  const taskGroups = useMemo<TaskGroup[]>(() => {
    if (activeTaskListId === 'archived_view' || filterMode === 'archived') {
      return [];
    }

    const priorityWeight: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };

    // Status Grouping: Used for explicit 'status' group and as default swimlanes in Board mode when groupBy is 'status' or 'none'
    if (groupBy === 'status' || (densityMode === 'board' && groupBy === 'none')) {
      const todo: TaskItem[] = [];
      const inProgress: TaskItem[] = [];
      const done: TaskItem[] = [];

      const pool = densityMode === 'board' ? [...displayedTasks, ...completedScopedTasks] : displayedTasks;
      const seenIds = new Set<string>();

      pool.forEach((t) => {
        if (seenIds.has(t.id)) return;
        seenIds.add(t.id);
        if (t.status === 'completed' || Boolean(t.completed)) {
          done.push(t);
        } else if (t.totalFocusSeconds > 0 || t.priority === 'high' || Boolean(t.starred)) {
          inProgress.push(t);
        } else {
          todo.push(t);
        }
      });

      const sortByPriorityAndDue = (arr: TaskItem[]) =>
        [...arr].sort((a, b) => {
          const diff = (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2);
          if (diff !== 0) return diff;
          if (!a.due) return 1;
          if (!b.due) return -1;
          return (a.due || '').localeCompare(b.due || '');
        });

      const groups: TaskGroup[] = [
        {
          id: 'status_todo',
          title: 'To Do',
          icon: <ListTodo className="h-3.5 w-3.5 text-zinc-500" />,
          accentClass: 'text-zinc-700 dark:text-zinc-300 font-semibold',
          tasks: sortByPriorityAndDue(todo),
        },
        {
          id: 'status_in_progress',
          title: 'In Focus / Urgent',
          icon: <Clock className="h-3.5 w-3.5 text-[#007AFF]" />,
          accentClass: 'text-[#007AFF] font-semibold',
          tasks: sortByPriorityAndDue(inProgress),
        },
        {
          id: 'status_completed',
          title: 'Completed',
          icon: <Check className="h-3.5 w-3.5 text-emerald-500" />,
          accentClass: 'text-emerald-500 font-semibold',
          tasks: done,
        },
      ];

      return densityMode === 'board' ? groups : groups.filter((g) => g.tasks.length > 0);
    }

    if (groupBy === 'none') {
      return [];
    }

    if (groupBy === 'due') {
      const overdue: TaskItem[] = [];
      const today: TaskItem[] = [];
      const tomorrow: TaskItem[] = [];
      const thisWeek: TaskItem[] = [];
      const later: TaskItem[] = [];
      const noDue: TaskItem[] = [];

      displayedTasks.forEach((t) => {
        if (!t.due) {
          noDue.push(t);
          return;
        }
        try {
          const parsed = parseISO(t.due);
          if (isPast(parsed) && !isToday(parsed)) {
            overdue.push(t);
          } else if (isToday(parsed)) {
            today.push(t);
          } else if (isTomorrow(parsed)) {
            tomorrow.push(t);
          } else if (isThisWeek(parsed, { weekStartsOn: 1 })) {
            thisWeek.push(t);
          } else {
            later.push(t);
          }
        } catch {
          noDue.push(t);
        }
      });

      const sortByPriorityThenTitle = (arr: TaskItem[]) =>
        [...arr].sort((a, b) => {
          const diff = (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2);
          if (diff !== 0) return diff;
          return (a.title || '').localeCompare(b.title || '');
        });

      const groups: TaskGroup[] = [
        {
          id: 'overdue',
          title: 'Past Due',
          icon: <AlertCircle className="h-3.5 w-3.5 text-rose-500" />,
          accentClass: 'text-rose-500 font-semibold',
          tasks: sortByPriorityThenTitle(overdue),
        },
        {
          id: 'today',
          title: 'Today',
          icon: <CalendarIcon className="h-3.5 w-3.5 text-[#007AFF]" />,
          accentClass: 'text-[#007AFF] font-semibold',
          tasks: sortByPriorityThenTitle(today),
        },
        {
          id: 'tomorrow',
          title: 'Tomorrow',
          icon: <Clock className="h-3.5 w-3.5 text-[#5856D6]" />,
          accentClass: 'text-[#5856D6] font-semibold',
          tasks: sortByPriorityThenTitle(tomorrow),
        },
        {
          id: 'this_week',
          title: 'This Week',
          icon: <CalendarIcon className="h-3.5 w-3.5 text-[#FF9500]" />,
          accentClass: 'text-[#FF9500] font-semibold',
          tasks: sortByPriorityThenTitle(thisWeek),
        },
        {
          id: 'later',
          title: 'Later',
          icon: <CalendarIcon className="h-3.5 w-3.5 text-zinc-400" />,
          accentClass: 'text-zinc-500 dark:text-zinc-400',
          tasks: sortByPriorityThenTitle(later),
        },
        {
          id: 'no_due',
          title: 'No Due Date',
          icon: <ListTodo className="h-3.5 w-3.5 text-zinc-400" />,
          accentClass: 'text-zinc-500 dark:text-zinc-400',
          tasks: sortByPriorityThenTitle(noDue),
        },
      ];

      return densityMode === 'board'
        ? groups.filter((g) => g.id !== 'overdue' || g.tasks.length > 0)
        : groups.filter((g) => g.tasks.length > 0);
    }

    if (groupBy === 'priority') {
      const high: TaskItem[] = [];
      const medium: TaskItem[] = [];
      const low: TaskItem[] = [];

      displayedTasks.forEach((t) => {
        if (t.priority === 'high') high.push(t);
        else if (t.priority === 'low') low.push(t);
        else medium.push(t);
      });

      const sortByDueDate = (arr: TaskItem[]) =>
        [...arr].sort((a, b) => {
          if (!a.due) return 1;
          if (!b.due) return -1;
          return (a.due || '').localeCompare(b.due || '');
        });

      const groups: TaskGroup[] = [
        {
          id: 'priority_high',
          title: 'High Priority',
          icon: <AlertCircle className="h-3.5 w-3.5 text-rose-500" />,
          accentClass: 'text-rose-500 font-semibold',
          tasks: sortByDueDate(high),
        },
        {
          id: 'priority_medium',
          title: 'Medium Priority',
          icon: <Clock className="h-3.5 w-3.5 text-amber-500" />,
          accentClass: 'text-amber-500 font-semibold',
          tasks: sortByDueDate(medium),
        },
        {
          id: 'priority_low',
          title: 'Low Priority',
          icon: <Check className="h-3.5 w-3.5 text-zinc-400" />,
          accentClass: 'text-zinc-400',
          tasks: sortByDueDate(low),
        },
      ];

      return densityMode === 'board' ? groups : groups.filter((g) => g.tasks.length > 0);
    }

    return [];
  }, [groupBy, displayedTasks, completedScopedTasks, densityMode, activeTaskListId, filterMode]);

  const toggleTaskExpanded = (taskId: string) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const handleInlineAddSubtask = (taskId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = inlineSubtaskInput[taskId]?.trim();
    if (!text) return;
    addSubtask(taskId, text);
    setInlineSubtaskInput((prev) => ({ ...prev, [taskId]: '' }));
  };

  const handleModalAddSubtask = () => {
    if (!editingTask || !modalNewSubtask.trim()) return;
    addSubtask(editingTask.id, modalNewSubtask.trim());
    setModalNewSubtask('');
  };

  const handleToggleToday = () => {
    setQuickDueDate((prev) => (prev === todayDateStr ? '' : todayDateStr));
  };

  const handleToggleTomorrow = () => {
    setQuickDueDate((prev) => (prev === tomorrowDateStr ? '' : tomorrowDateStr));
  };

  const handleOpenCalendar = () => {
    if (datePickerInputRef.current) {
      if (typeof (datePickerInputRef.current as any).showPicker === 'function') {
        try {
          (datePickerInputRef.current as any).showPicker();
        } catch {
          datePickerInputRef.current.focus();
        }
      } else {
        datePickerInputRef.current.focus();
      }
    }
  };

  const normalizeDueToDateInput = (due?: string): string => {
    if (!due) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(due)) return due;
    try {
      return format(parseISO(due), 'yyyy-MM-dd');
    } catch {
      return due.slice(0, 10);
    }
  };

  const handleOpenEditCalendar = () => {
    if (editDatePickerRef.current) {
      if (typeof (editDatePickerRef.current as any).showPicker === 'function') {
        try {
          (editDatePickerRef.current as any).showPicker();
          return;
        } catch {
          // fallback below
        }
      }
      editDatePickerRef.current.focus();
      editDatePickerRef.current.click();
    }
  };

  const handleInlineDateTrigger = (e: React.MouseEvent, task: TaskItem) => {
    e.stopPropagation();
    const input = inlineDateInputRef.current;
    if (input && typeof (input as any).showPicker === 'function') {
      setInlineDateTaskId(task.id);
      input.value = normalizeDueToDateInput(task.due);
      try {
        (input as any).showPicker();
        return;
      } catch {
        // fallback to modal
      }
    }
    openEditModal(task);
  };

  const lastSubmittedRef = useRef<{ title: string; time: number } | null>(null);

  const handleQuickAdd = async (e?: React.FormEvent, overrideDate?: string) => {
    if (e) e.preventDefault();

    const rawTitle = quickTaskTitle.trim();
    if (!rawTitle) return;

    const { cleanTitle, extractedTags } = cleanTitleWithHashtags(rawTitle);
    const finalTitle = (cleanTitle || rawTitle).trim();
    if (!finalTitle) return;

    const now = Date.now();
    if (
      lastSubmittedRef.current &&
      lastSubmittedRef.current.title === finalTitle.toLowerCase() &&
      now - lastSubmittedRef.current.time < 1200
    ) {
      return;
    }
    lastSubmittedRef.current = { title: finalTitle.toLowerCase(), time: now };

    const dueDateToUse = overrideDate !== undefined ? overrideDate : quickDueDate;

    // Immediately reset input fields to prevent double submission
    setQuickTaskTitle('');
    setQuickDueDate('');

    try {
      const defaultList = uniqueTaskLists.find((l) => l.isDefault) || uniqueTaskLists[0];
      const defaultListId = defaultList?.id || 'list_default';
      const targetListId =
        activeTaskListId === 'all' ||
        activeTaskListId === 'archived_view' ||
        activeTaskListId === 'starred' ||
        activeTaskListId === 'today' ||
        activeTaskListId === 'upcoming'
          ? defaultListId
          : (activeList?.id || activeTaskListId);

      const initialTags = Array.from(
        new Set([
          ...extractedTags,
          ...(selectedTag ? [normalizeTag(selectedTag)] : []),
        ])
      );

      // If adding while in Starred view, ensure new task is starred so it is immediately visible
      const isStarred = activeTaskListId === 'starred';

      // If adding while in Today or Upcoming view without explicit date, default appropriately so it is immediately visible
      let resolvedDue = dueDateToUse || undefined;
      if (!resolvedDue) {
        if (activeTaskListId === 'today') {
          resolvedDue = todayDateStr;
        } else if (activeTaskListId === 'upcoming') {
          resolvedDue = tomorrowDateStr;
        }
      }

      const targetList = uniqueTaskLists.find((l) => l.id === targetListId);
      await createTask({
        title: finalTitle,
        due: resolvedDue,
        taskListId: targetListId,
        taskListName: targetList?.title || (targetListId === defaultListId ? defaultList?.title : undefined),
        priority: 'medium',
        starred: isStarred,
        tags: initialTags,
      });

      // If user was filtering by archived only, switch back to active so the new task is visible
      if (filterMode === 'archived') {
        setFilterMode('active');
      }
    } finally {
      quickInputRef.current?.focus();
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowRight') {
      const isAtEnd =
        e.currentTarget.selectionStart === e.currentTarget.value.length &&
        e.currentTarget.selectionEnd === e.currentTarget.value.length;
      if (isAtEnd || !e.currentTarget.value) {
        e.preventDefault();
        todayBtnRef.current?.focus();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleQuickAdd();
    }
  };

  const handleTodayKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      tomorrowBtnRef.current?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      quickInputRef.current?.focus();
    } else if (e.key === ' ') {
      e.preventDefault();
      handleToggleToday();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleQuickAdd(undefined, todayDateStr);
    }
  };

  const handleTomorrowKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      calendarBtnRef.current?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      todayBtnRef.current?.focus();
    } else if (e.key === ' ') {
      e.preventDefault();
      handleToggleTomorrow();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleQuickAdd(undefined, tomorrowDateStr);
    }
  };

  const handleCalendarKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (quickTaskTitle.trim()) {
        addBtnRef.current?.focus();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      tomorrowBtnRef.current?.focus();
    } else if (e.key === ' ') {
      e.preventDefault();
      handleOpenCalendar();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (quickTaskTitle.trim()) {
        handleQuickAdd();
      } else {
        handleOpenCalendar();
      }
    }
  };

  const handleAddBtnKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      calendarBtnRef.current?.focus();
    }
  };

  const handleStartFocus = (task: TaskItem) => {
    startTimer(task);
    navigate('/focus');
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    const { cleanTitle } = cleanTitleWithHashtags(task.title);
    setEditTitle(cleanTitle || task.title);
    setEditNotes(task.notes || '');
    setEditDue(normalizeDueToDateInput(task.due));
    setEditPriority(task.priority);
    setEditStarred(Boolean(task.starred));
    setEditTags(getEffectiveTaskTags(task));
    setNewTagInput('');
    setModalNewSubtask('');
  };

  const handleAddEditTag = (tagToAdd?: string) => {
    const raw = tagToAdd !== undefined ? tagToAdd : newTagInput;
    const clean = normalizeTag(raw);
    if (!clean) return;
    if (!editTags.includes(clean)) {
      setEditTags((prev) => [...prev, clean]);
    }
    setNewTagInput('');
  };

  const handleRemoveEditTag = (tagToRemove: string) => {
    setEditTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;

    const titleExtract = cleanTitleWithHashtags(editTitle.trim());
    const notesTags = extractHashtags(editNotes.trim());
    const combinedTags = mergeTags(editTags, [...titleExtract.extractedTags, ...notesTags]);

    await updateTask(editingTask.id, {
      title: titleExtract.cleanTitle || editTitle.trim(),
      notes: editNotes.trim(),
      due: editDue || undefined,
      priority: editPriority,
      starred: editStarred,
      tags: combinedTags,
    });

    setEditingTask(null);
  };

  const handleCreateNewList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    const created = await createTaskList(newListTitle.trim());
    setNewListTitle('');
    setIsNewListModalOpen(false);
    if (created?.id) {
      setActiveTaskListId(created.id);
    }
  };

  // Header Title
  const headerTitle = useMemo(() => {
    if (activeTaskListId === 'all') return 'All Tasks';
    if (activeTaskListId === 'starred') return 'Starred Tasks';
    if (activeTaskListId === 'today') return 'Today';
    if (activeTaskListId === 'upcoming') return 'Upcoming';
    if (activeTaskListId === 'archived_view') return 'Archived Tasks';
    if (activeList?.title) return activeList.title;
    const taskWithName = tasks.find(
      (t) =>
        (t.taskListId === activeTaskListId ||
          (activeTaskListId.startsWith('gtl_') && t.taskListId === activeTaskListId.replace('gtl_', '')) ||
          (!activeTaskListId.startsWith('gtl_') && t.taskListId === `gtl_${activeTaskListId}`)) &&
        t.taskListName
    );
    if (taskWithName?.taskListName) return taskWithName.taskListName;
    return 'My Tasks';
  }, [activeTaskListId, activeList, tasks]);

  // Dedicated Apple Liquid Glass Kanban Board Card
  const renderBoardCard = (t: TaskItem) => {
    const isCompleted = t.status === 'completed' || Boolean(t.completed);
    const isArchived = Boolean(t.archived);
    const isOverdue = t.due && isPast(parseISO(t.due)) && !isToday(parseISO(t.due)) && !isCompleted;
    const isDueToday = t.due && isToday(parseISO(t.due)) && !isCompleted;
    const effectiveTags = getEffectiveTaskTags(t);
    const completedSubtasks = (t.subtasks || []).filter((s) => s.completed).length;
    const totalSubtasks = (t.subtasks || []).length;
    const subtaskProgress = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

    return (
      <div
        key={t.id}
        onClick={() => openEditModal(t)}
        className={`group relative flex flex-col p-3.5 rounded-2xl transition-all duration-200 cursor-pointer task-item-enter swiftui-press ${
          isCompleted || isArchived
            ? 'border border-black/[0.04] dark:border-white/[0.04] bg-white/40 dark:bg-zinc-900/30 opacity-60 backdrop-blur-sm'
            : 'bg-white/90 dark:bg-zinc-900/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.08)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.6)] hover:border-black/[0.12] dark:hover:border-white/[0.16] hover:-translate-y-0.5 active:scale-[0.98]'
        }`}
      >
        {/* Top Header: Circular Checkbox, Priority Badge & Star Action */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleTaskComplete(t.id);
              }}
              className={`apple-checkbox rounded-[999px] shrink-0 ${isCompleted ? 'checked' : ''}`}
              aria-label="Toggle complete"
            >
              {isCompleted && (
                <Check className="h-2.5 w-2.5 stroke-[3.5] text-white apple-check-spring" />
              )}
            </button>

            {isArchived && (
              <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                Archived
              </span>
            )}
          </div>

          {/* Star Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStar(t);
            }}
            className={`p-1 rounded-lg transition-all duration-150 swiftui-press cursor-pointer shrink-0 ${
              t.starred
                ? 'text-[#FF9F0A]'
                : 'text-zinc-400 hover:text-[#FF9F0A] opacity-0 group-hover:opacity-100'
            }`}
            title={t.starred ? 'Starred task' : 'Star task'}
          >
            <Star className={`h-3.5 w-3.5 ${t.starred ? 'fill-[#FF9F0A] text-[#FF9F0A]' : ''}`} />
          </button>
        </div>

        {/* Task Title */}
        <h4
          className={`text-[13px] font-semibold leading-snug tracking-tight line-clamp-2 transition-colors ${
            isCompleted
              ? 'line-through text-zinc-400 dark:text-zinc-500'
              : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#007AFF] dark:group-hover:text-[#0A84FF]'
          }`}
        >
          {t.title}
        </h4>

        {/* Notes preview */}
        {t.notes && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
            {t.notes}
          </p>
        )}

        {/* Subtask Progress */}
        {totalSubtasks > 0 && (
          <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-white/[0.04]">
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500 mb-1">
              <span className="flex items-center gap-1">
                <CheckSquare className="h-3 w-3" />
                <span>Subtasks</span>
              </span>
              <span>{completedSubtasks}/{totalSubtasks}</span>
            </div>
            <div className="h-1 w-full bg-zinc-100 dark:bg-white/[0.08] rounded-md overflow-hidden">
              <div
                className="h-full bg-[#007AFF] transition-all duration-300 rounded-md"
                style={{ width: `${subtaskProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Tags */}
        {effectiveTags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2.5">
            {effectiveTags.map((tg) => (
              <span
                key={tg}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedTag(selectedTag === tg.toLowerCase() ? null : tg.toLowerCase());
                }}
                className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition-all duration-150 cursor-pointer shadow-xs active:scale-95 swiftui-press ${
                  selectedTag === tg.toLowerCase()
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-zinc-900 dark:border-white font-semibold'
                    : 'bg-zinc-100/70 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400 border-black/[0.04] dark:border-white/[0.06] hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                #{tg}
              </span>
            ))}
          </div>
        )}

        {/* Footer: Due date, focus metrics, and progressive disclosure actions */}
        <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-zinc-100 dark:border-white/[0.04]">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {t.due ? (
              <button
                type="button"
                onClick={(e) => handleInlineDateTrigger(e, t)}
                className={`text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-80 transition-opacity ${
                  isOverdue
                    ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 font-semibold'
                    : isDueToday
                    ? 'text-[#007AFF] dark:text-[#0A84FF] bg-blue-50 dark:bg-blue-950/40 font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.06]'
                }`}
                title="Update due date"
              >
                <Clock className="h-2.5 w-2.5 shrink-0" />
                <span>{formatGoogleTasksDue(t.due)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => handleInlineDateTrigger(e, t)}
                className="text-[10px] text-zinc-400 dark:text-zinc-500 hover:text-[#007AFF] dark:hover:text-[#0A84FF] font-mono flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                title="Add due date"
              >
                <CalendarIcon className="h-2.5 w-2.5 shrink-0" />
                <span>Add date</span>
              </button>
            )}

            {t.totalFocusSeconds > 0 && (
              <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-zinc-100/60 dark:bg-white/[0.04]">
                <Clock className="h-2.5 w-2.5 text-[#007AFF]" />
                {formatSecondsToHoursMinutes(t.totalFocusSeconds)}
              </span>
            )}
          </div>

          {/* Quick Actions (Progressive disclosure on hover) */}
          <div
            className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {!isCompleted && !isArchived && (
              <button
                type="button"
                onClick={() => handleStartFocus(t)}
                className="p-1 rounded-md text-zinc-400 hover:text-[#007AFF] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer swiftui-press"
                title="Focus on this task"
              >
                <Clock className="h-3 w-3 text-[#007AFF]" />
              </button>
            )}

            {isArchived || isCompleted ? (
              <button
                type="button"
                onClick={() => unarchiveTask(t.id)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer swiftui-press"
                title="Restore task"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => archiveTask(t.id)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer swiftui-press"
                title="Archive task"
              >
                <Archive className="h-3 w-3" />
              </button>
            )}

            <button
              type="button"
              onClick={() => deleteTask(t.id)}
              className="p-1 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer swiftui-press"
              title="Delete task"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Render a task item across density modes
  const renderTaskItem = (t: TaskItem) => {
    const isCompleted = t.status === 'completed' || Boolean(t.completed);
    const isArchived = Boolean(t.archived);
    const isOverdue = t.due && isPast(parseISO(t.due)) && !isToday(parseISO(t.due)) && !isCompleted;
    const isDueToday = t.due && isToday(parseISO(t.due)) && !isCompleted;
    const isExpanded = expandedTaskIds.has(t.id);

    // Compact Mode: Apple Inset Row with hairline divider
    if (densityMode === 'compact') {
      return (
        <div
          key={t.id}
          className={`group py-2.5 px-3 border-b border-zinc-100 dark:border-white/[0.05] last:border-0 transition-colors duration-150 task-item-enter swiftui-row ${
            isArchived || isCompleted ? 'opacity-60' : ''
          }`}
        >
          <HStack alignment="center" spacing={3} className="w-full justify-between">
            <HStack alignment="center" spacing={3} className="min-w-0 flex-1">
              {/* Apple circular spring checkbox */}
              <button
                onClick={() => toggleTaskComplete(t.id)}
                className={`apple-checkbox rounded-[999px] ${isCompleted ? 'checked' : ''}`}
                aria-label="Toggle complete"
              >
                {isCompleted && (
                  <Check className="h-2.5 w-2.5 stroke-[3.5] text-white apple-check-spring" />
                )}
              </button>

              {/* Title & Metadata */}
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => openEditModal(t)}
              >
                <HStack alignment="center" spacing={2} wrap>
                  <span
                    className={`text-[13px] font-medium transition-colors ${
                      isCompleted
                        ? 'line-through text-zinc-400 dark:text-zinc-500'
                        : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#007AFF] dark:group-hover:text-[#0A84FF]'
                    }`}
                  >
                    {t.title}
                  </span>

                  {/* Due Date Tag */}
                  {t.due && (
                    <span
                      className={`text-[11px] font-medium px-1.5 py-0.2 rounded-md flex items-center gap-1 shrink-0 ${
                        isOverdue
                          ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 font-semibold'
                          : isDueToday
                          ? 'text-[#007AFF] dark:text-[#0A84FF] bg-blue-50 dark:bg-blue-950/40 font-semibold'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Clock className="h-2.5 w-2.5 shrink-0" />
                      <span>{formatGoogleTasksDue(t.due)}</span>
                    </span>
                  )}

                  {/* Focus duration badge */}
                  {t.totalFocusSeconds > 0 && (
                    <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {formatSecondsToHoursMinutes(t.totalFocusSeconds)}
                    </span>
                  )}

                  {/* Subtasks summary */}
                  {t.subtasks && t.subtasks.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTaskExpanded(t.id);
                      }}
                      className="flex items-center gap-1 text-[11px] font-mono text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 px-1.5 py-0.2 rounded-md bg-zinc-100 dark:bg-white/[0.06] transition-colors cursor-pointer swiftui-press"
                    >
                      <CheckSquare className="h-2.5 w-2.5 text-zinc-400" />
                      <span>
                        {t.subtasks.filter((s) => s.completed).length}/{t.subtasks.length} subtasks
                      </span>
                      <ChevronDown
                        className={`h-2.5 w-2.5 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}

                  {/* Tags */}
                  {getEffectiveTaskTags(t).map((tg) => (
                    <span
                      key={tg}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTag(selectedTag === tg.toLowerCase() ? null : tg.toLowerCase());
                      }}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border transition-all duration-150 cursor-pointer shadow-xs active:scale-95 swiftui-press ${
                        selectedTag === tg.toLowerCase()
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-zinc-900 dark:border-white font-semibold'
                          : 'bg-zinc-100/80 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 border-black/[0.04] dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      #{tg}
                    </span>
                  ))}
                </HStack>
              </div>
            </HStack>

            {/* Quick Actions (Hover Reveal for Zero Clutter) */}
            <HStack alignment="center" spacing={1} className="shrink-0">
              {/* Quick date add/update button */}
              <button
                type="button"
                onClick={(e) => handleInlineDateTrigger(e, t)}
                className="p-1 rounded-lg text-zinc-400 hover:text-[#007AFF] dark:hover:text-[#0A84FF] opacity-0 group-hover:opacity-100 transition-all duration-150 swiftui-press cursor-pointer"
                title={t.due ? 'Update due date' : 'Add due date'}
                aria-label={t.due ? 'Update due date' : 'Add due date'}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
              </button>

              {/* Star toggle button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleStar(t);
                }}
                className={`p-1 rounded-lg transition-all duration-150 swiftui-press cursor-pointer ${
                  t.starred
                    ? 'text-[#FF9F0A]'
                    : 'text-zinc-400 hover:text-[#FF9F0A] opacity-0 group-hover:opacity-100'
                }`}
                title={t.starred ? 'Starred task' : 'Star task'}
              >
                <Star className={`h-3.5 w-3.5 ${t.starred ? 'fill-[#FF9F0A] text-[#FF9F0A]' : ''}`} />
              </button>

              {!isCompleted && !isArchived && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <input
                    type="checkbox"
                    checked={focusSelection.has(t.id)}
                    onChange={(e) => {
                      e.stopPropagation();
                      toggleFocusSelect(t.id);
                    }}
                    className="h-3.5 w-3.5 rounded-sm border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-0 cursor-pointer"
                    title="Select for multi-task Pomodoro"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStartFocus(t)}
                    className="h-5 text-[10px] px-1.5 gap-1 text-zinc-700 dark:text-zinc-300 swiftui-press rounded-md border-zinc-200 dark:border-zinc-700"
                    title="Start Focus on this task"
                  >
                    <Clock className="h-2.5 w-2.5 text-[#007AFF]" />
                    <span>Focus</span>
                  </Button>
                </div>
              )}

              {isArchived || isCompleted ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => unarchiveTask(t.id)}
                  className="h-6 w-6 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors swiftui-press"
                  title="Restore / Unarchive task"
                >
                  <RotateCcw className="h-3 w-3" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => archiveTask(t.id)}
                  className="h-6 w-6 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity swiftui-press"
                  title="Archive task"
                >
                  <Archive className="h-3 w-3" />
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteTask(t.id)}
                className="h-6 w-6 text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity swiftui-press"
                title="Delete task"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </HStack>
          </HStack>

          {/* Expanded Subtasks Tree (SwiftUI Spring) */}
          {isExpanded && (
            <div
              className="mt-2 ml-7 pl-3 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-1.5 animate-slide-down"
              onClick={(e) => e.stopPropagation()}
            >
              {(t.subtasks || []).map((st) => (
                <div key={st.id} className="flex items-center justify-between text-xs py-0.5 group/st">
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleSubtask(t.id, st.id)}
                      className={`h-4 w-4 rounded-[999px] border flex items-center justify-center transition-all ${
                        st.completed
                          ? 'bg-[#007AFF] border-[#007AFF] text-white'
                          : 'border-zinc-400 dark:border-zinc-600 hover:border-[#007AFF]'
                      }`}
                    >
                      {st.completed && <Check className="h-2 w-2 stroke-[3.5]" />}
                    </button>
                    <span
                      className={`truncate text-xs ${
                        st.completed ? 'line-through text-zinc-400' : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {st.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => deleteSubtask(t.id, st.id)}
                    className="text-zinc-400 hover:text-rose-500 p-0.5 opacity-0 group/st:opacity-100 transition-opacity cursor-pointer"
                    title="Delete subtask"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <form onSubmit={(e) => handleInlineAddSubtask(t.id, e)} className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="Add subtask..."
                  value={inlineSubtaskInput[t.id] || ''}
                  onChange={(e) => setInlineSubtaskInput((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  className="text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/80 rounded-md px-2.5 py-0.5 flex-1 focus:outline-none focus:ring-1 focus:ring-[#007AFF]"
                />
                <Button type="submit" variant="outline" size="sm" className="h-5 text-[10px] px-2 rounded-md swiftui-press">
                  Add
                </Button>
              </form>
            </div>
          )}
        </div>
      );
    }

    // Comfortable Mode: Elegant Apple Reminders Card
    return (
      <div
        key={t.id}
        className={`group p-3.5 rounded-2xl border transition-all duration-200 task-item-enter swiftui-press ${
          isArchived || isCompleted
            ? 'border-black/[0.05] dark:border-white/[0.04] bg-white/40 dark:bg-white/[0.02] opacity-70 backdrop-blur-sm'
            : 'liquid-glass-card liquid-glass-interactive'
        }`}
      >
        <HStack alignment="top" spacing={3} className="w-full justify-between">
          <HStack alignment="top" spacing={3} className="min-w-0 flex-1">
            {/* Circular Checkbox (Apple style) */}
            <button
              onClick={() => toggleTaskComplete(t.id)}
              className={`apple-checkbox mt-0.5 rounded-[999px] ${isCompleted ? 'checked' : ''}`}
              aria-label="Toggle complete"
            >
              {isCompleted && (
                <Check className="h-2.5 w-2.5 stroke-[3.5] text-white apple-check-spring" />
              )}
            </button>

            {/* Task Title & Details */}
            <VStack
              alignment="leading"
              spacing={1}
              className="min-w-0 flex-1 cursor-pointer"
              onClick={() => openEditModal(t)}
            >
            <span
              className={`text-[14px] font-medium block truncate transition-colors ${
                isCompleted
                  ? 'line-through text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#007AFF] dark:group-hover:text-[#0A84FF]'
              }`}
            >
              {t.title}
            </span>
            {t.notes && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                {t.notes}
              </p>
            )}

            <HStack alignment="center" spacing={2} wrap className="mt-1.5">
              {(activeTaskListId === 'all' ||
                activeTaskListId === 'archived_view' ||
                activeTaskListId === 'starred' ||
                activeTaskListId === 'today' ||
                activeTaskListId === 'upcoming') && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 border border-zinc-200/50 dark:border-white/[0.05]">
                  {uniqueTaskLists.find((l) => isTaskInList(t, l, uniqueTaskLists))?.title || t.taskListName || 'My Tasks'}
                </span>
              )}

              {t.due && (
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-md flex items-center gap-1.5 ${
                    isOverdue
                      ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 font-semibold'
                      : isDueToday
                      ? 'text-[#007AFF] dark:text-[#0A84FF] bg-blue-50 dark:bg-blue-950/40 font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.06]'
                  }`}
                >
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>{formatGoogleTasksDue(t.due)}</span>
                </span>
              )}

              {t.totalFocusSeconds > 0 && (
                <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatSecondsToHoursMinutes(t.totalFocusSeconds)} ({t.pomodoroCount} pomodoros)
                </span>
              )}

              {isArchived && (
                <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-zinc-400">
                  Archived
                </Badge>
              )}

              {/* Subtasks summary toggle */}
              {t.subtasks && t.subtasks.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleTaskExpanded(t.id);
                  }}
                  className="flex items-center gap-1 text-[11px] font-mono text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] transition-colors cursor-pointer swiftui-press"
                >
                  <CheckSquare className="h-3 w-3 text-zinc-400" />
                  <span>
                    {t.subtasks.filter((s) => s.completed).length}/{t.subtasks.length} subtasks
                  </span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              )}

              {/* Task Tags */}
              {getEffectiveTaskTags(t).length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {getEffectiveTaskTags(t).map((tg) => (
                    <span
                      key={tg}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTag(selectedTag === tg.toLowerCase() ? null : tg.toLowerCase());
                      }}
                      className={`text-xs font-mono px-2.5 py-0.5 rounded-full border transition-all duration-150 cursor-pointer shadow-xs active:scale-95 swiftui-press ${
                        selectedTag === tg.toLowerCase()
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 border-zinc-900 dark:border-white font-semibold'
                          : 'bg-zinc-100/80 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 border-black/[0.04] dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                      title={`Filter by tag #${tg}`}
                    >
                      #{tg}
                    </span>
                  ))}
                </div>
              )}
            </HStack>

            {/* Expanded Subtasks View */}
            {isExpanded && (
              <div
                className="mt-3 ml-2 pl-3 border-l-2 border-zinc-200 dark:border-zinc-800 space-y-1.5 animate-slide-down"
                onClick={(e) => e.stopPropagation()}
              >
                {(t.subtasks || []).map((st) => (
                  <div key={st.id} className="flex items-center justify-between text-xs py-0.5 group/st">
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleSubtask(t.id, st.id)}
                        className={`h-4 w-4 rounded-[999px] border flex items-center justify-center transition-all ${
                          st.completed
                            ? 'bg-[#007AFF] border-[#007AFF] text-white'
                            : 'border-zinc-400 dark:border-zinc-600 hover:border-[#007AFF]'
                        }`}
                      >
                        {st.completed && <Check className="h-2 w-2 stroke-[3.5]" />}
                      </button>
                      <span className={`truncate ${st.completed ? 'line-through text-zinc-400' : 'text-zinc-700 dark:text-zinc-300'}`}>
                        {st.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => deleteSubtask(t.id, st.id)}
                      className="text-zinc-400 hover:text-rose-500 p-0.5 opacity-0 group/st:opacity-100 transition-opacity cursor-pointer"
                      title="Delete subtask"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                <form onSubmit={(e) => handleInlineAddSubtask(t.id, e)} className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    placeholder="Add subtask..."
                    value={inlineSubtaskInput[t.id] || ''}
                    onChange={(e) => setInlineSubtaskInput((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    className="text-xs bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-md px-2 py-1 flex-1 focus:outline-none"
                  />
                  <Button type="submit" variant="outline" size="sm" className="h-6 text-[10px] px-2 rounded-md swiftui-press">
                    Add
                  </Button>
                </form>
              </div>
            )}
          </VStack>
        </HStack>

        {/* Actions (Smooth Fade on Hover) */}
        <HStack alignment="center" spacing={1} className="shrink-0 ml-3">
          {/* Quick date add/update button */}
          <button
            type="button"
            onClick={(e) => handleInlineDateTrigger(e, t)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-[#007AFF] dark:hover:text-[#0A84FF] opacity-0 group-hover:opacity-100 transition-colors cursor-pointer swiftui-press"
            title={t.due ? 'Update due date' : 'Add due date'}
            aria-label={t.due ? 'Update due date' : 'Add due date'}
          >
            <CalendarIcon className="h-4 w-4" />
          </button>

          {/* Star toggle button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStar(t);
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer swiftui-press ${
              t.starred
                ? 'text-[#FF9F0A]'
                : 'text-zinc-400 hover:text-[#FF9F0A] opacity-0 group-hover:opacity-100'
            }`}
            title={t.starred ? 'Starred task' : 'Star task'}
          >
            <Star className={`h-4 w-4 ${t.starred ? 'fill-[#FF9F0A] text-[#FF9F0A]' : ''}`} />
          </button>

          {!isCompleted && !isArchived && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <input
                type="checkbox"
                checked={focusSelection.has(t.id)}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleFocusSelect(t.id);
                }}
                className="h-3.5 w-3.5 rounded-sm border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-0 cursor-pointer"
                title="Select for multi-task Pomodoro"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStartFocus(t)}
                className="h-6 text-xs px-2 gap-1 text-zinc-700 dark:text-zinc-300 rounded-lg swiftui-press border-zinc-200 dark:border-zinc-700"
                title="Start Focus on this task"
              >
                <Clock className="h-3 w-3 text-[#007AFF]" />
                <span>Focus</span>
              </Button>
            </div>
          )}

          {isArchived || isCompleted ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => unarchiveTask(t.id)}
              className="h-7 w-7 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors swiftui-press"
              title="Restore / Unarchive task"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => archiveTask(t.id)}
              className="h-7 w-7 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity swiftui-press"
              title="Archive task"
            >
              <Archive className="h-3.5 w-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => deleteTask(t.id)}
            className="h-7 w-7 text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity swiftui-press"
            title="Delete task"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </HStack>
      </HStack>
    </div>
    );
  };

  return (
    <div className="relative flex flex-col md:flex-row h-full min-w-0 overflow-hidden bg-gradient-to-br from-[#f8f9fc] via-[#f1f2f6] to-[#e8eaf0] dark:from-[#111113] dark:via-[#161619] dark:to-[#0f0f11]">
      {/* Ambient SwiftUI glass luminescence backdrops (static, non-interactive) */}
      <div className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 rounded-[999px] bg-blue-500/10 dark:bg-blue-600/15 blur-[100px]" />
      <div className="pointer-events-none absolute top-1/3 -right-24 w-96 h-96 rounded-[999px] bg-indigo-500/10 dark:bg-indigo-600/15 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 w-80 h-80 rounded-[999px] bg-sky-400/10 dark:bg-sky-500/10 blur-[90px]" />

      {/* Apple Reminders Sidebar (Desktop >= md) */}
      <div className="hidden md:flex w-full md:w-64 lg:w-72 p-4 flex-col gap-4 shrink-0 border-r border-white/80 dark:border-white/10 bg-white/60 dark:bg-[#1a1a1d]/65 backdrop-blur-3xl shadow-[inset_-1px_0_0_0_rgba(255,255,255,0.6)] dark:shadow-[inset_-1px_0_0_0_rgba(255,255,255,0.04)]">
        {/* Search Bar in Sidebar (Apple Reminders Location) */}
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-7 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] backdrop-blur-md border border-black/[0.05] dark:border-white/[0.08] text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#007AFF]/60 focus:bg-white/80 dark:focus:bg-white/[0.1] transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Apple Reminders 2x2 Category Tiles */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Today Tile */}
          <button
            type="button"
            onClick={() => {
              setActiveTaskListId('today');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`apple-reminders-tile flex flex-col justify-between text-left cursor-pointer ${
              activeTaskListId === 'today'
                ? 'ring-2 ring-[#007AFF] bg-blue-50/80 dark:bg-[#007AFF]/25 border-[#007AFF]/40 dark:border-[#007AFF]/50 shadow-[0_4px_16px_rgba(0,122,255,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_16px_rgba(0,122,255,0.25),inset_0_1px_1px_rgba(255,255,255,0.25)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="h-7 w-7 rounded-lg bg-[#007AFF] text-white flex items-center justify-center shadow-xs">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {todayTasksCount}
              </span>
            </div>
            <span className="text-xs font-semibold mt-2 text-zinc-600 dark:text-zinc-400">
              Today
            </span>
          </button>

          {/* Scheduled / Upcoming Tile */}
          <button
            type="button"
            onClick={() => {
              setActiveTaskListId('upcoming');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`apple-reminders-tile flex flex-col justify-between text-left cursor-pointer ${
              activeTaskListId === 'upcoming'
                ? 'ring-2 ring-[#FF9500] bg-amber-50/80 dark:bg-[#FF9500]/25 border-[#FF9500]/40 dark:border-[#FF9500]/50 shadow-[0_4px_16px_rgba(255,149,0,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_16px_rgba(255,149,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.25)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="h-7 w-7 rounded-lg bg-[#FF9500] text-white flex items-center justify-center shadow-xs">
                <Clock className="h-4 w-4" />
              </div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {upcomingTasksCount}
              </span>
            </div>
            <span className="text-xs font-semibold mt-2 text-zinc-600 dark:text-zinc-400">
              Upcoming
            </span>
          </button>

          {/* All Tasks Tile */}
          <button
            type="button"
            onClick={() => {
              setActiveTaskListId('all');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`apple-reminders-tile flex flex-col justify-between text-left cursor-pointer ${
              activeTaskListId === 'all'
                ? 'ring-2 ring-[#5856D6] bg-indigo-50/80 dark:bg-[#5856D6]/25 border-[#5856D6]/40 dark:border-[#5856D6]/50 shadow-[0_4px_16px_rgba(88,86,214,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_16px_rgba(88,86,214,0.25),inset_0_1px_1px_rgba(255,255,255,0.25)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="h-7 w-7 rounded-lg bg-[#5856D6] text-white flex items-center justify-center shadow-xs">
                <CheckSquare className="h-4 w-4" />
              </div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {totalActiveTasksCount}
              </span>
            </div>
            <span className="text-xs font-semibold mt-2 text-zinc-600 dark:text-zinc-400">
              All Tasks
            </span>
          </button>

          {/* Starred Tile */}
          <button
            type="button"
            onClick={() => {
              setActiveTaskListId('starred');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`apple-reminders-tile flex flex-col justify-between text-left cursor-pointer ${
              activeTaskListId === 'starred'
                ? 'ring-2 ring-[#FF9F0A] bg-amber-50/80 dark:bg-[#FF9F0A]/25 border-[#FF9F0A]/40 dark:border-[#FF9F0A]/50 shadow-[0_4px_16px_rgba(255,159,10,0.18),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_16px_rgba(255,159,10,0.25),inset_0_1px_1px_rgba(255,255,255,0.25)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="h-7 w-7 rounded-lg bg-[#FF9F0A] text-white flex items-center justify-center shadow-xs">
                <Star className="h-4 w-4 fill-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {totalStarredCount}
              </span>
            </div>
            <span className="text-xs font-semibold mt-2 text-zinc-600 dark:text-zinc-400">
              Starred
            </span>
          </button>
        </div>

        {/* My Lists Section */}
        <div className="flex-1 flex flex-col min-h-0 pt-2 border-t border-zinc-200/80 dark:border-white/[0.06]">
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              My Lists
            </span>
            <button
              type="button"
              onClick={() => setIsNewListModalOpen(true)}
              className="h-6 w-6 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.08] flex items-center justify-center transition-all cursor-pointer swiftui-press"
              title="Create new list"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-0.5 overflow-y-auto flex-1 pr-1">
            {uniqueTaskLists.map((list) => {
              const count = tasks.filter((t) => {
                if (t.archived || t.status === 'completed' || t.completed) return false;
                return isTaskInList(t, list, uniqueTaskLists);
              }).length;

              const isSelected = list.id === activeTaskListId;

              return (
                <button
                  key={list.id}
                  onClick={() => {
                    setActiveTaskListId(list.id);
                    if (activeTaskListId === 'archived_view') setFilterMode('active');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 cursor-pointer swiftui-press ${
                    isSelected
                      ? 'bg-white/80 dark:bg-white/[0.14] text-zinc-950 dark:text-white font-semibold backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.12)] border border-black/[0.04] dark:border-white/[0.08]'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-2.5 h-2.5 rounded-[999px] bg-[#007AFF] shrink-0" />
                    <span className="truncate">{list.title}</span>
                  </div>
                  {count > 0 && (
                    <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Google Tasks style "+ Create new list" CTA */}
            <button
              type="button"
              onClick={() => setIsNewListModalOpen(true)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-white/50 dark:hover:bg-white/[0.06] rounded-xl transition-all cursor-pointer swiftui-press mt-1"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>Create new list</span>
            </button>
          </div>
        </div>

        {/* Tags Section In Sidebar */}
        {allUniqueTags.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-1">
            <div className="flex items-center justify-between px-2 text-[11px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              <span>Tags</span>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 font-normal normal-case cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>
            <div className="space-y-0.5 max-h-28 overflow-y-auto pr-1">
              {allUniqueTags.map(([tag, count]) => {
                const isSelected = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    onClick={() => setSelectedTag(isSelected ? null : tag)}
                    title={`Filter by tag #${tag}`}
                    className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer swiftui-press ${
                      isSelected
                        ? 'bg-white/80 dark:bg-white/[0.14] text-zinc-950 dark:text-white font-semibold backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.12)] border border-black/[0.04] dark:border-white/[0.08]'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-zinc-400 font-mono">#</span>
                      <span className="truncate">{tag}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(tagFocusTimeMap.get(tag) || 0) > 0 && (
                        <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                          {formatSecondsToHoursMinutes(tagFocusTimeMap.get(tag) || 0)}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                        {count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Archived Section In Sidebar */}
        <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.06]">
          <button
            onClick={() => {
              setActiveTaskListId('archived_view');
              setFilterMode('archived');
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 cursor-pointer swiftui-press ${
              activeTaskListId === 'archived_view'
                ? 'bg-white/80 dark:bg-white/[0.14] text-zinc-950 dark:text-white font-semibold backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.12)] border border-black/[0.04] dark:border-white/[0.08]'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-white/40 dark:hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center gap-2 truncate">
              <Archive className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span className="truncate">Archived Tasks</span>
            </div>
            {totalArchivedTasksCount > 0 && (
              <span className="text-[11px] font-mono text-zinc-400">
                {totalArchivedTasksCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Sleek Category Filter Pill Bar (< md) */}
      <div className="md:hidden w-full overflow-x-auto no-scrollbar scroll-smooth touch-pan-x [-webkit-overflow-scrolling:touch] py-2 px-3.5 border-b border-black/[0.05] dark:border-white/[0.08] bg-white/75 dark:bg-[#161619]/80 backdrop-blur-xl shrink-0 z-10 sticky top-0">
        <div className="flex items-center gap-1.5 min-w-max">
          {/* Today Pill */}
          <button
            type="button"
            data-testid="mobile-pill-today"
            aria-label={`Today tasks (${todayTasksCount})`}
            onClick={() => {
              setActiveTaskListId('today');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 swiftui-press active:scale-95 ${
              activeTaskListId === 'today'
                ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35)]'
                : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.05] dark:border-white/[0.08]'
            }`}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            <span>Today</span>
            <span className="font-mono text-[11px] opacity-80">({todayTasksCount})</span>
          </button>

          {/* Upcoming Pill */}
          <button
            type="button"
            data-testid="mobile-pill-upcoming"
            aria-label={`Upcoming tasks (${upcomingTasksCount})`}
            onClick={() => {
              setActiveTaskListId('upcoming');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 swiftui-press active:scale-95 ${
              activeTaskListId === 'upcoming'
                ? 'bg-[#FF9500] text-white shadow-[0_2px_8px_rgba(255,149,0,0.35)]'
                : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.05] dark:border-white/[0.08]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Upcoming</span>
            <span className="font-mono text-[11px] opacity-80">({upcomingTasksCount})</span>
          </button>

          {/* All Tasks Pill */}
          <button
            type="button"
            data-testid="mobile-pill-all"
            aria-label={`All tasks (${totalActiveTasksCount})`}
            onClick={() => {
              setActiveTaskListId('all');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 swiftui-press active:scale-95 ${
              activeTaskListId === 'all'
                ? 'bg-[#5856D6] text-white shadow-[0_2px_8px_rgba(88,86,214,0.35)]'
                : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.05] dark:border-white/[0.08]'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>All</span>
            <span className="font-mono text-[11px] opacity-80">({totalActiveTasksCount})</span>
          </button>

          {/* Flagged / Starred Pill */}
          <button
            type="button"
            data-testid="mobile-pill-flagged"
            aria-label={`Flagged tasks (${totalStarredCount})`}
            onClick={() => {
              setActiveTaskListId('starred');
              if (filterMode === 'archived') setFilterMode('active');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 swiftui-press active:scale-95 ${
              activeTaskListId === 'starred'
                ? 'bg-[#FF9F0A] text-white shadow-[0_2px_8px_rgba(255,159,10,0.35)]'
                : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.05] dark:border-white/[0.08]'
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            <span>Flagged</span>
            <span className="font-mono text-[11px] opacity-80">({totalStarredCount})</span>
          </button>

          {/* Custom Lists */}
          {uniqueTaskLists.map((list) => {
            const count = tasks.filter((t) => {
              if (t.archived || t.status === 'completed' || t.completed) return false;
              return isTaskInList(t, list, uniqueTaskLists);
            }).length;
            const isSelected = list.id === activeTaskListId;

            return (
              <button
                key={list.id}
                type="button"
                data-testid={`mobile-pill-list-${list.id}`}
                aria-label={`${list.title} (${count})`}
                onClick={() => {
                  setActiveTaskListId(list.id);
                  if (activeTaskListId === 'archived_view') setFilterMode('active');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 swiftui-press active:scale-95 ${
                  isSelected
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 shadow-xs'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-black/[0.05] dark:border-white/[0.08]'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span className="truncate max-w-[120px]">{list.title}</span>
                {count > 0 && <span className="font-mono text-[11px] opacity-80">({count})</span>}
              </button>
            );
          })}

          {/* + New List */}
          <button
            type="button"
            onClick={() => setIsNewListModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-zinc-500 dark:text-zinc-400 bg-black/[0.02] dark:bg-white/[0.04] border border-dashed border-zinc-300 dark:border-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100 swiftui-press active:scale-95"
            title="Create new list"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
        </div>
      </div>

      {/* Main Task List Area (World-Class Clean Canvas) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto p-3.5 sm:p-6 md:p-8 w-full max-w-6xl xl:max-w-7xl 2xl:max-w-full mx-auto space-y-4 sm:space-y-5 tasks-zoomout-container">
        {/* Apple Reminders Large Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-2 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                {headerTitle}
              </h1>

              {/* Discreet Sync Status Button */}
              <button
                type="button"
                onClick={handleSyncOrReconnect}
                disabled={isSyncing || isReconnecting}
                className={`p-1.5 rounded-lg transition-all duration-150 swiftui-press cursor-pointer ${
                  isGoogleTokenExpired
                    ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
                title={
                  isGoogleTokenExpired
                    ? 'Google session expired. Click to reconnect.'
                    : lastSyncTime
                    ? `Google Tasks Synced ${lastSyncTime.toLocaleTimeString()}`
                    : 'Sync with Google Tasks'
                }
              >
                {isGoogleTokenExpired ? (
                  <AlertCircle className={`h-4 w-4 ${isReconnecting ? 'animate-spin' : ''}`} />
                ) : (
                  <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin text-[#007AFF]' : ''}`} />
                )}
              </button>

              {/* Delete Custom List */}
              {activeList &&
                !activeList.isDefault &&
                activeTaskListId !== 'all' &&
                activeTaskListId !== 'archived_view' &&
                activeTaskListId !== 'starred' &&
                activeTaskListId !== 'today' &&
                activeTaskListId !== 'upcoming' && (
                  <button
                    type="button"
                    onClick={() => deleteTaskList(activeList.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer swiftui-press"
                    title="Delete current task list"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
            </div>

            <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500 mt-1">
              {displayedTasks.length} {displayedTasks.length === 1 ? 'task' : 'tasks'}
            </p>
          </div>

          {/* Streamlined Apple Segmented Controls Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            {completedUnarchivedCount > 0 && activeTaskListId !== 'archived_view' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => archiveCompletedTasks(activeTaskListId)}
                className="h-7 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 gap-1.5 rounded-lg swiftui-press"
                title="Archive completed tasks"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Archive Completed ({completedUnarchivedCount})</span>
              </Button>
            )}

            {activeTaskListId === 'archived_view' && archivedScopedTasks.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => clearArchivedTasks(activeTaskListId)}
                className="h-7 text-xs text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 gap-1.5 rounded-lg swiftui-press"
                title="Clear all archived tasks"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear All Archived</span>
              </Button>
            )}

            {/* Apple Segmented Density Selector */}
            <div className="flex items-center rounded-xl p-1 liquid-glass-segmented shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)]">
              {(['compact', 'comfortable', 'board'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleSetDensityMode(mode)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg capitalize transition-all duration-150 swiftui-press cursor-pointer ${
                    densityMode === mode
                      ? 'liquid-glass-segment-active text-zinc-950 dark:text-zinc-50'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                  title={`${mode.charAt(0).toUpperCase() + mode.slice(1)} density mode`}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>

            {/* Filter/Group/Sort Toolbar Dropdowns */}
            <div className="flex items-center rounded-xl p-1 liquid-glass-segmented shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)]">
              <select
                value={groupBy}
                onChange={(e) => handleSetGroupBy(e.target.value as any)}
                className="bg-transparent text-xs font-medium text-zinc-600 dark:text-zinc-300 px-2 py-1 focus:outline-none cursor-pointer"
              >
                <option value="due" className="dark:bg-zinc-900">Due Date</option>
                <option value="status" className="dark:bg-zinc-900">Status</option>
                <option value="priority" className="dark:bg-zinc-900">Priority</option>
                <option value="none" className="dark:bg-zinc-900">Flat List</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-xs font-medium text-zinc-600 dark:text-zinc-300 px-2 py-1 focus:outline-none cursor-pointer border-l border-zinc-300 dark:border-white/10"
              >
                <option value="order" className="dark:bg-zinc-900">Default</option>
                <option value="due" className="dark:bg-zinc-900">Due Date</option>
                <option value="priority" className="dark:bg-zinc-900">Priority</option>
                <option value="title" className="dark:bg-zinc-900">Title</option>
              </select>

              {activeTaskListId !== 'archived_view' && (
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value as any)}
                  className="bg-transparent text-xs font-medium text-zinc-600 dark:text-zinc-300 px-2 py-1 focus:outline-none cursor-pointer border-l border-zinc-300 dark:border-white/10"
                >
                  <option value="active" className="dark:bg-zinc-900">Active</option>
                  <option value="archived" className="dark:bg-zinc-900">Archived</option>
                  <option value="all" className="dark:bg-zinc-900">All</option>
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Google Session Expiration Alert */}
        {isGoogleTokenExpired && (
          <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/30 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs view-enter">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Google Tasks Session Expired
                </div>
                <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                  OAuth tokens expire after 1 hour. Reconnect your account to resume 2-way sync.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSyncOrReconnect}
              disabled={isReconnecting || isSyncing}
              className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white rounded-xl swiftui-press"
            >
              {isReconnecting ? 'Reconnecting...' : 'Reconnect & Sync'}
            </Button>
          </div>
        )}

        {/* Active Tag Filter Indicator */}
        {selectedTag && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-200/80 dark:bg-white/[0.08] backdrop-blur-md text-xs border border-black/[0.04] dark:border-white/[0.08] shadow-xs gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">Filtered by tag:</span>
              <span className="font-mono px-3 py-0.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 font-semibold text-xs shadow-xs">
                #{selectedTag}
              </span>
              <span className="text-zinc-500 font-mono text-xs">
                ({displayedTasks.length} {displayedTasks.length === 1 ? 'task' : 'tasks'}
                {(tagFocusTimeMap.get(selectedTag.toLowerCase()) || 0) > 0 && (
                  <span> • {formatSecondsToHoursMinutes(tagFocusTimeMap.get(selectedTag.toLowerCase()) || 0)} focus time</span>
                )})
              </span>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSessionTags([selectedTag]);
                  setSessionIntention(`Focus on #${selectedTag}`);
                  navigate('/focus');
                }}
                className="h-6 text-[11px] px-2.5 rounded-full text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 swiftui-press"
                title={`Start focus session for #${selectedTag}`}
              >
                <Clock className="h-3 w-3 mr-1" />
                Focus on #{selectedTag}
              </Button>
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer text-xs"
                aria-label="Clear Filter"
              >
                <X className="h-3 w-3" />
                <span>Clear Filter</span>
              </button>
            </div>
          </div>
        )}

        {/* Multi-Task Focus Launch Banner */}
        {focusSelection.size > 0 && (
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-lg animate-slide-down">
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <Clock className="h-4 w-4" />
              <span>{focusSelection.size} {focusSelection.size === 1 ? 'task' : 'tasks'} selected for Pomodoro</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartMultiTaskFocus}
                className="h-7 text-xs px-3 bg-[#007AFF] text-white hover:bg-[#0062cc] rounded-xl swiftui-press"
              >
                Start Multi-Task Focus
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFocusSelection(new Set())}
                className="h-7 text-xs px-2 text-zinc-400 hover:text-white dark:hover:text-black"
              >
                Clear
              </Button>
            </div>
          </div>
        )}

        {/* Apple Reminders Task List Card Surface */}
        <div className={`space-y-4 ${densityMode !== 'board' ? 'apple-card-surface liquid-glass-card p-4 sm:p-6' : ''}`}>
          {/* Apple Style Inline Quick Add Bar with Today, Tomorrow, Calendar CTA & Keyboard Navigation */}
          {activeTaskListId !== 'archived_view' && (
            <form
              onSubmit={(e) => handleQuickAdd(e)}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 pb-3 border-b border-black/[0.05] dark:border-white/[0.06] group focus-within:border-[#007AFF]/60 transition-colors"
            >
              <div className="h-5 w-5 rounded-full border-2 border-dashed border-zinc-300 dark:border-zinc-600 flex items-center justify-center text-zinc-400 group-focus-within:border-[#007AFF] group-focus-within:text-[#007AFF] transition-colors shrink-0">
                <Plus className="h-3 w-3 stroke-[3]" />
              </div>
              <input
                ref={quickInputRef}
                type="text"
                placeholder="Add a task (press Enter to save)..."
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                onKeyDown={handleInputKeyDown}
                className="flex-1 min-w-[180px] bg-transparent text-sm font-medium text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Today Pill CTA */}
                <button
                  ref={todayBtnRef}
                  type="button"
                  onClick={handleToggleToday}
                  onKeyDown={handleTodayKeyDown}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-all swiftui-press flex items-center gap-1 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-900 ${
                    quickDueDate === todayDateStr
                      ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-zinc-900 dark:hover:text-zinc-100 border border-black/[0.05] dark:border-white/[0.08]'
                  }`}
                  title="Due Today (Arrow Right from title, Enter to create task)"
                >
                  Today
                </button>

                {/* Tomorrow Pill CTA */}
                <button
                  ref={tomorrowBtnRef}
                  type="button"
                  onClick={handleToggleTomorrow}
                  onKeyDown={handleTomorrowKeyDown}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-all swiftui-press flex items-center gap-1 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-900 ${
                    quickDueDate === tomorrowDateStr
                      ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-zinc-900 dark:hover:text-zinc-100 border border-black/[0.05] dark:border-white/[0.08]'
                  }`}
                  title="Due Tomorrow (Arrow Right from Today, Enter to create task)"
                >
                  Tomorrow
                </button>

                {/* Calendar CTA */}
                <div className="relative flex items-center">
                  <button
                    ref={calendarBtnRef}
                    type="button"
                    onClick={handleOpenCalendar}
                    onKeyDown={handleCalendarKeyDown}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-all swiftui-press flex items-center gap-1.5 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-900 ${
                      quickDueDate && quickDueDate !== todayDateStr && quickDueDate !== tomorrowDateStr
                        ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-zinc-900 dark:hover:text-zinc-100 border border-black/[0.05] dark:border-white/[0.08]'
                    }`}
                    title="Choose a custom date from calendar"
                  >
                    <CalendarIcon className="h-3 w-3" />
                    <span>
                      {quickDueDate && quickDueDate !== todayDateStr && quickDueDate !== tomorrowDateStr
                        ? format(parseISO(quickDueDate), 'MMM d')
                        : 'Calendar'}
                    </span>
                    {quickDueDate && quickDueDate !== todayDateStr && quickDueDate !== tomorrowDateStr && (
                      <span
                        role="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickDueDate('');
                        }}
                        className="hover:opacity-75"
                        title="Clear date"
                      >
                        <X className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>

                  <input
                    ref={datePickerInputRef}
                    type="date"
                    value={quickDueDate}
                    onChange={(e) => setQuickDueDate(e.target.value)}
                    className="sr-only"
                    tabIndex={-1}
                    aria-label="Select custom due date"
                  />
                </div>

                {/* Add CTA Button */}
                {quickTaskTitle.trim() && (
                  <Button
                    ref={addBtnRef}
                    type="submit"
                    variant="primary"
                    size="sm"
                    onKeyDown={handleAddBtnKeyDown}
                    className="h-6 px-3 text-[11px] font-semibold rounded-full bg-[#007AFF] text-white hover:bg-[#0062cc] shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] swiftui-press"
                  >
                    Add
                  </Button>
                )}
              </div>
            </form>
          )}

          {/* Tasks Rendering Area */}
          {displayedTasks.length === 0 ? (
            <div className="py-16 text-center text-xs text-zinc-400 animate-fade-in">
              {searchQuery
                ? 'No tasks match your search.'
                : activeTaskListId === 'starred'
                ? 'No starred tasks found.'
                : activeTaskListId === 'today'
                ? 'No tasks due today. All caught up!'
                : activeTaskListId === 'upcoming'
                ? 'No upcoming tasks scheduled.'
                : activeTaskListId === 'archived_view'
                ? 'No archived tasks yet.'
                : completedScopedTasks.length > 0 && filterMode === 'active'
                ? `All active tasks completed! (${completedScopedTasks.length} completed below)`
                : 'No tasks. Click above to add a task!'}
            </div>
          ) : densityMode === 'board' ? (
            taskGroups.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start animate-fade-in">
                {taskGroups.map((group) => (
                  <div
                    key={group.id}
                    className="flex flex-col rounded-3xl bg-zinc-100/60 dark:bg-white/[0.03] backdrop-blur-md border border-black/[0.04] dark:border-white/[0.06] p-3.5 min-w-0 transition-all duration-200"
                  >
                    {/* Swimlane Column Header */}
                    <div className="flex items-center justify-between pb-3 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="p-1.5 rounded-xl bg-white dark:bg-white/[0.08] shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-black/[0.04] dark:border-white/[0.08]">
                          {group.icon}
                        </div>
                        <span className={`text-xs font-bold truncate ${group.accentClass}`}>
                          {group.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-white/80 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 border border-black/[0.04] dark:border-white/[0.06] shadow-xs">
                        {group.tasks.length}
                      </span>
                    </div>

                    {/* Swimlane Column Cards */}
                    <div className="space-y-2.5 overflow-y-auto max-h-[calc(100vh-280px)] pr-0.5">
                      {group.tasks.length > 0 ? (
                        group.tasks.map(renderBoardCard)
                      ) : (
                        <div className="py-10 px-4 text-center border border-dashed border-zinc-200/80 dark:border-white/[0.08] rounded-2xl flex flex-col items-center justify-center gap-1.5 text-zinc-400 dark:text-zinc-500">
                          <ListTodo className="h-5 w-5 stroke-1 opacity-50" />
                          <span className="text-[11px]">No tasks</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-start animate-fade-in">
                {displayedTasks.map(renderBoardCard)}
              </div>
            )
          ) : taskGroups.length > 0 ? (
            <div className="space-y-6">
              {taskGroups.map((group) => {
                const isCollapsed = collapsedGroups.has(group.id);
                return (
                  <div key={group.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapse(group.id)}
                      className="flex items-center gap-2 w-full text-left py-1 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors group cursor-pointer swiftui-press"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {group.icon}
                        <span className={`truncate ${group.accentClass}`}>
                          {group.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400">
                        ({group.tasks.length})
                      </span>
                      <div className="flex-1 h-px bg-zinc-100 dark:bg-white/[0.05] ml-2" />
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                    </button>

                    {!isCollapsed && (
                      <div
                        className={`animate-slide-down ${
                          densityMode === 'compact'
                            ? 'divide-y divide-zinc-100 dark:divide-white/[0.05]'
                            : 'space-y-2.5 pt-1'
                        }`}
                      >
                        {group.tasks.map(renderTaskItem)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className={
                densityMode === 'compact'
                  ? 'divide-y divide-zinc-100 dark:divide-white/[0.05]'
                  : 'space-y-2.5'
              }
            >
              {displayedTasks.map(renderTaskItem)}
            </div>
          )}
        </div>

        {/* Collapsible Completed Section */}
        {((filterMode === 'active' && completedScopedTasks.length > 0) || filterMode === 'all') &&
          activeTaskListId !== 'archived_view' &&
          (densityMode !== 'board' || groupBy !== 'status') && (
          <div className="pt-2 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={toggleCompletedSection}
                className="flex items-center gap-2 text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors group cursor-pointer swiftui-press"
              >
                <ChevronRight
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isCompletedSectionOpen ? 'rotate-90 text-zinc-700 dark:text-zinc-300' : ''
                  }`}
                />
                <span>Completed</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-200/60 dark:bg-white/[0.06] text-zinc-500">
                  {completedScopedTasks.length}
                </span>
              </button>

              <div className="flex items-center gap-2">
                {user && !user.isGuest && isCompletedSectionOpen && (
                  <button
                    type="button"
                    disabled={isLoadingCloudCompleted}
                    onClick={async () => {
                      setIsLoadingCloudCompleted(true);
                      try {
                        await fetchCompletedTasksFromCloud(50);
                      } finally {
                        setIsLoadingCloudCompleted(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer swiftui-press px-2 py-0.5 rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                    title="Load older completed tasks on-demand from cloud"
                  >
                    <RefreshCw className={`h-3 w-3 ${isLoadingCloudCompleted ? 'animate-spin' : ''}`} />
                    <span>{isLoadingCloudCompleted ? 'Loading...' : 'Fetch from Cloud'}</span>
                  </button>
                )}

                {isCompletedSectionOpen && completedScopedTasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => archiveCompletedTasks(activeTaskListId)}
                    className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors cursor-pointer swiftui-press"
                    title="Archive all completed tasks in this list"
                  >
                    Archive Completed
                  </button>
                )}
              </div>
            </div>

            {isCompletedSectionOpen && (
              <div
                className={`animate-slide-down ${
                  densityMode === 'compact'
                    ? 'divide-y divide-zinc-100 dark:divide-white/[0.05] apple-card-surface liquid-glass-card p-2 sm:p-4'
                    : 'space-y-2.5 pt-1'
                }`}
              >
                {completedScopedTasks.length > 0 ? (
                  completedScopedTasks.map(renderTaskItem)
                ) : (
                  <div className="py-6 text-center text-xs text-zinc-400">
                    No completed tasks in local storage. Click &quot;Fetch from Cloud&quot; to load past records.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Collapsible Archived Section */}
        {filterMode === 'active' && archivedScopedTasks.length > 0 && activeTaskListId !== 'archived_view' && (
          <div className="pt-2 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsArchivedSectionOpen(!isArchivedSectionOpen)}
                className="flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors group cursor-pointer swiftui-press"
              >
                <ChevronRight
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isArchivedSectionOpen ? 'rotate-90 text-zinc-700 dark:text-zinc-300' : ''
                  }`}
                />
                <span>Archived Tasks</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-200/60 dark:bg-white/[0.06] text-zinc-500">
                  {archivedScopedTasks.length}
                </span>
              </button>

              {isArchivedSectionOpen && (
                <button
                  type="button"
                  onClick={() => clearArchivedTasks(activeTaskListId)}
                  className="text-xs text-rose-500 hover:text-rose-600 transition-colors cursor-pointer swiftui-press"
                  title="Clear all archived tasks from this list"
                >
                  Clear Archive
                </button>
              )}
            </div>

            {isArchivedSectionOpen && (
              <div className="space-y-1.5 pt-1 animate-slide-down">
                {archivedScopedTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-200/50 dark:border-white/[0.04] bg-white/40 dark:bg-white/[0.02] opacity-75 hover:opacity-100 transition-opacity"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        onClick={() => unarchiveTask(t.id)}
                        className="apple-checkbox checked rounded-[999px]"
                        title="Click to restore / unarchive"
                      >
                        <Check className="h-2 w-2 stroke-[3.5] text-white" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-medium line-through text-zinc-400 dark:text-zinc-500 block truncate">
                          {t.title}
                        </span>
                        {t.archivedAt && (
                          <span className="text-[10px] text-zinc-400 font-mono">
                            Archived {new Date(t.archivedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => unarchiveTask(t.id)}
                        className="h-6 text-xs px-2 gap-1 text-zinc-500 hover:text-zinc-900 rounded-md swiftui-press"
                        title="Restore task"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Restore</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteTask(t.id)}
                        className="h-6 w-6 text-zinc-400 hover:text-rose-500 rounded-md swiftui-press"
                        title="Delete permanently"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shared hidden inline date picker for quick task date updates */}
      <input
        ref={inlineDateInputRef}
        type="date"
        className="sr-only"
        tabIndex={-1}
        aria-label="Quick update task due date"
        onChange={(e) => {
          if (inlineDateTaskId) {
            updateTask(inlineDateTaskId, { due: e.target.value || undefined });
            setInlineDateTaskId(null);
          }
        }}
      />

      {/* Edit Task Modal */}
      {/* Edit Task Modal (Streamlined Google Tasks & SwiftUI Experience) */}
      <Modal
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        title="Edit Task Details"
        headerActions={
          <HStack alignment="center" spacing={1}>
            <button
              type="button"
              onClick={() => setEditStarred(!editStarred)}
              className={`p-1.5 rounded-lg transition-all duration-150 swiftui-press cursor-pointer ${
                editStarred
                  ? 'text-[#FF9F0A] bg-amber-500/10'
                  : 'text-zinc-400 hover:text-[#FF9F0A] hover:bg-zinc-100 dark:hover:bg-white/10'
              }`}
              title={editStarred ? 'Starred task' : 'Star task'}
              aria-label={editStarred ? 'Starred task' : 'Star task'}
            >
              <Star className={`h-4 w-4 ${editStarred ? 'fill-[#FF9F0A] text-[#FF9F0A] apple-star-pop' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (editingTask) deleteTask(editingTask.id);
                setEditingTask(null);
              }}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors swiftui-press cursor-pointer"
              title="Delete task"
              aria-label="Delete task"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </HStack>
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          {/* Title row with Google Tasks circular checkbox */}
          <div>
            <label htmlFor="edit-task-title-input" className="sr-only">
              Task Title
            </label>
            <HStack alignment="top" spacing={2.5}>
              <button
                type="button"
                onClick={() => {
                  if (editingTask) toggleTaskComplete(editingTask.id);
                }}
                className={`apple-checkbox mt-0.5 rounded-[999px] ${
                  currentEditingTask?.status === 'completed' ? 'checked' : ''
                }`}
                aria-label="Toggle complete"
              >
                {currentEditingTask?.status === 'completed' && (
                  <Check className="h-2.5 w-2.5 stroke-[3.5] text-white apple-check-spring" />
                )}
              </button>
              <input
                id="edit-task-title-input"
                aria-label="Task Title"
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Task title"
                required
                autoFocus
                className={`flex-1 text-base sm:text-lg font-semibold tracking-tight bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 border-0 focus:outline-none focus:ring-0 p-0 transition-colors ${
                  currentEditingTask?.status === 'completed' ? 'line-through text-zinc-400 dark:text-zinc-500' : ''
                }`}
              />
            </HStack>
          </div>

          {/* Notes area */}
          <div>
            <label htmlFor="edit-task-notes-input" className="sr-only">
              Notes
            </label>
            <textarea
              id="edit-task-notes-input"
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Add details, background context, or links..."
              className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] backdrop-blur-md p-3 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 shadow-[0_1px_2px_rgba(0,0,0,0.03),inset_0_1px_0_0_rgba(255,255,255,0.7)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),inset_0_1px_0_0_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 focus:border-[#007AFF] focus:bg-white/80 dark:focus:bg-[#202024]/80 transition-all resize-none"
            />
          </div>

          {/* Minimal Google Tasks / Apple Reminders Quick Metadata Bar */}
          <div className="space-y-2.5 pt-0.5">
            <HStack alignment="center" spacing={1.5} wrap>
              {/* Today Pill */}
              <button
                type="button"
                onClick={() => setEditDue(editDue === todayDateStr ? '' : todayDateStr)}
                className={`h-7 px-2.5 rounded-full text-xs font-medium transition-all swiftui-press cursor-pointer ${
                  editDue === todayDateStr
                    ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                    : 'bg-white/50 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                Today
              </button>

              {/* Tomorrow Pill */}
              <button
                type="button"
                onClick={() => setEditDue(editDue === tomorrowDateStr ? '' : tomorrowDateStr)}
                className={`h-7 px-2.5 rounded-full text-xs font-medium transition-all swiftui-press cursor-pointer ${
                  editDue === tomorrowDateStr
                    ? 'bg-[#007AFF] text-white shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                    : 'bg-white/50 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                Tomorrow
              </button>

              {/* Custom Date Picker Trigger + Clear Button */}
              <div className="relative flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleOpenEditCalendar}
                  className={`flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-xs font-medium cursor-pointer transition-all swiftui-press ${
                    editDue && editDue !== todayDateStr && editDue !== tomorrowDateStr
                      ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] font-semibold'
                      : 'bg-white/50 dark:bg-white/[0.05] backdrop-blur-md border-black/[0.06] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-white/80 dark:hover:bg-white/10'
                  }`}
                >
                  <CalendarIcon className="h-3 w-3 shrink-0" />
                  <span>
                    {editDue && editDue !== todayDateStr && editDue !== tomorrowDateStr
                      ? formatGoogleTasksDue(editDue)
                      : 'Pick date'}
                  </span>
                </button>
                <input
                  ref={editDatePickerRef}
                  id="edit-task-due-picker"
                  type="date"
                  value={editDue}
                  onChange={(e) => setEditDue(e.target.value)}
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Due date"
                />
                {editDue && (
                  <button
                    type="button"
                    onClick={() => setEditDue('')}
                    className="h-7 w-7 flex items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-zinc-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer swiftui-press"
                    title="Clear due date"
                    aria-label="Clear due date"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </HStack>

            {/* Priority Segmented Chip Selector */}
            <HStack alignment="center" spacing={0.5} className="rounded-lg p-0.5 bg-white/50 dark:bg-white/[0.05] backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08]">
              {(['low', 'medium', 'high'] as const).map((p) => {
                const isSelected = editPriority === p;
                const badgeColor =
                  p === 'high'
                    ? isSelected
                    ? 'bg-rose-500 text-white shadow-[0_1px_4px_rgba(244,63,94,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]'
                    : 'text-rose-600 dark:text-rose-400'
                  : p === 'medium'
                  ? isSelected
                    ? 'bg-[#FF9500] text-white shadow-[0_1px_4px_rgba(255,149,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]'
                    : 'text-amber-600 dark:text-amber-400'
                  : isSelected
                  ? 'bg-zinc-700 dark:bg-zinc-600 text-white shadow-[0_1px_3px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-zinc-500 dark:text-zinc-400';
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setEditPriority(p)}
                    className={`px-2.5 py-0.5 text-xs font-semibold rounded-md capitalize transition-all duration-150 swiftui-press cursor-pointer ${
                      isSelected
                        ? badgeColor
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </HStack>
          </div>

          {/* Subtasks Section (Minimal Google Tasks Checklist) */}
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <ListTodo className="h-3.5 w-3.5 text-zinc-400" />
                <span>Subtasks ({currentEditingTask?.subtasks?.length || 0})</span>
              </span>
            </div>

            {currentEditingTask?.subtasks && currentEditingTask.subtasks.length > 0 && (
              <div className="space-y-1 pl-0.5">
                {currentEditingTask.subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="group/st flex items-center justify-between text-xs py-1 px-2 rounded-lg hover:bg-white/60 dark:hover:bg-white/[0.04] backdrop-blur-xs transition-colors"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => currentEditingTask && toggleSubtask(currentEditingTask.id, st.id)}
                        className={`apple-checkbox h-4 w-4 rounded-[999px] ${st.completed ? 'checked' : ''}`}
                        aria-label="Toggle subtask complete"
                      >
                        {st.completed && <Check className="h-2 w-2 stroke-[3.5] text-white apple-check-spring" />}
                      </button>
                      <span
                        className={`truncate text-xs ${
                          st.completed ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {st.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => currentEditingTask && deleteSubtask(currentEditingTask.id, st.id)}
                      className="text-zinc-400 hover:text-rose-500 p-1 opacity-0 group-hover/st:opacity-100 transition-opacity rounded-md hover:bg-zinc-200/50 dark:hover:bg-zinc-800 cursor-pointer"
                      title="Delete subtask"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Seamless Inline Add Subtask Input (Google Tasks Style) */}
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/50 dark:bg-white/[0.04] backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] focus-within:border-[#007AFF]/60 focus-within:bg-blue-50/15 dark:focus-within:bg-blue-950/20 transition-all">
              <Plus className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                placeholder="New subtask title..."
                value={modalNewSubtask}
                onChange={(e) => setModalNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleModalAddSubtask();
                  }
                }}
                className="text-xs bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 flex-1 focus:outline-none"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleModalAddSubtask}
                className="h-5 text-[11px] px-2 text-[#007AFF] hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-md swiftui-press"
              >
                Add Subtask
              </Button>
            </div>
          </div>

          {/* Tags Section (Minimal Apple Reminders Style) */}
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-zinc-400" />
                <span>Tags ({editTags.length})</span>
              </span>
            </div>

            {editTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                {editTags.map((tg) => (
                  <span
                    key={tg}
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full bg-white/60 dark:bg-white/[0.06] backdrop-blur-md text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/[0.08] shadow-xs animate-scale-in"
                  >
                    <span>#{tg}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEditTag(tg)}
                      className="text-zinc-400 hover:text-rose-500 p-0.5 cursor-pointer rounded-xs"
                      aria-label={`Remove tag ${tg}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Seamless Inline Add Tag Input */}
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/50 dark:bg-white/[0.04] backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] focus-within:border-[#007AFF]/60 focus-within:bg-blue-50/15 dark:focus-within:bg-blue-950/20 transition-all">
              <Hash className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                placeholder="New tag (e.g. backend, deepwork)..."
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddEditTag();
                  }
                }}
                className="text-xs bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 flex-1 focus:outline-none"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleAddEditTag()}
                className="h-5 text-[11px] px-2 text-[#007AFF] hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-md swiftui-press"
              >
                Add Tag
              </Button>
            </div>
          </div>

          {/* Footer Actions */}
          <HStack alignment="center" spacing={2} className="justify-end pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingTask(null)}
              className="rounded-xl swiftui-press bg-white/50 dark:bg-white/[0.06] backdrop-blur-md border border-zinc-200/80 dark:border-white/[0.08] hover:bg-white/80 dark:hover:bg-white/10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="rounded-xl bg-[#007AFF] hover:bg-[#0062cc] text-white font-medium shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] swiftui-press"
            >
              Save Changes
            </Button>
          </HStack>
        </form>
      </Modal>

      {/* New Task List Modal */}
      <Modal
        isOpen={isNewListModalOpen}
        onClose={() => setIsNewListModalOpen(false)}
        title="Create New Task List"
        description="Organize tasks into distinct domains or projects."
      >
        <form onSubmit={handleCreateNewList} className="space-y-4">
          <Input
            label="List Name"
            placeholder="e.g., Engineering Objectives"
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            className="rounded-xl bg-white/50 dark:bg-white/[0.04] backdrop-blur-md border-black/[0.08] dark:border-white/[0.1]"
            required
            autoFocus
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsNewListModalOpen(false)}
              className="rounded-xl swiftui-press bg-white/50 dark:bg-white/[0.06] backdrop-blur-md border border-zinc-200/80 dark:border-white/[0.08] hover:bg-white/80 dark:hover:bg-white/10"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="rounded-xl bg-[#007AFF] text-white hover:bg-[#0062cc] shadow-[0_2px_8px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] swiftui-press"
            >
              Create List
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mobile Floating Action Button (FAB) for one-tap task creation */}
      <button
        type="button"
        data-testid="mobile-task-fab"
        aria-label="Create Task"
        title="Create Task"
        onClick={() => {
          quickInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => {
            quickInputRef.current?.focus();
          }, 100);
        }}
        className="md:hidden fixed bottom-24 right-4 z-40 h-14 w-14 rounded-full bg-[#007AFF] text-white shadow-[0_8px_24px_rgba(0,122,255,0.45),inset_0_1px_1px_rgba(255,255,255,0.4)] flex items-center justify-center active:scale-90 transition-transform swiftui-press cursor-pointer border border-white/20"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>
    </div>
  );
};
