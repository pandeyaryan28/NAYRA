import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Pause,
  Play,
  Grid,
  X,
  BookOpen,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  ExerciseQuestion,
  ExerciseOptionKey,
  ExerciseMode,
  ExerciseAttempt,
} from '@/types/ca';
import { calculateAttemptMetrics, saveExerciseAttempt } from '@/lib/ca/exerciseStorage';
import { QuestionPalette } from './QuestionPalette';
import { QuestionGraphVisualizer } from './QuestionGraphVisualizer';
import { Button } from '../Button';
import { Card } from '../Card';
import { MathText } from '../MathText';
import { cn } from '@/lib/utils';

interface ExerciseSessionViewProps {
  chapterNumber: number;
  chapterId: string;
  chapterTitle: string;
  unitNumber?: number | null;
  unitTitle?: string | null;
  mode: ExerciseMode;
  questions: ExerciseQuestion[];
  isCustomSubset?: boolean;
  onComplete: (attempt: ExerciseAttempt) => void;
  onExit: () => void;
}

export const ExerciseSessionView: React.FC<ExerciseSessionViewProps> = ({
  chapterNumber,
  chapterId,
  chapterTitle,
  unitNumber,
  unitTitle,
  mode,
  questions,
  isCustomSubset,
  onComplete,
  onExit,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, ExerciseOptionKey>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [showPaletteModal, setShowPaletteModal] = useState(false);
  const [showDesktopPalette, setShowDesktopPalette] = useState(true);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showPracticeAnswer, setShowPracticeAnswer] = useState<Record<string, boolean>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fullscreen Mode Toggle (HTML5 Fullscreen API with Viewport Immersive Body Portal)
  const toggleFullscreen = useCallback(async () => {
    try {
      const isCurrentlyFs = Boolean(
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
      );

      if (!isCurrentlyFs && !isFullscreen) {
        setIsFullscreen(true);
        try {
          if (document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
          } else if ((document.documentElement as unknown as { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen) {
            await (document.documentElement as unknown as { webkitRequestFullscreen: () => Promise<void> }).webkitRequestFullscreen();
          }
        } catch (err) {
          console.warn('Native requestFullscreen unavailable or rejected, active via portal fallback:', err);
        }
      } else {
        setIsFullscreen(false);
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (
            (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement &&
            (document as unknown as { webkitExitFullscreen?: () => Promise<void> }).webkitExitFullscreen
          ) {
            await (document as unknown as { webkitExitFullscreen: () => Promise<void> }).webkitExitFullscreen();
          }
        } catch (err) {
          console.warn('Exit fullscreen rejected:', err);
        }
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, [isFullscreen]);

  // Synchronize native browser fullscreen changes (e.g. Esc key pressed)
  useEffect(() => {
    const handleFsChange = () => {
      const isFs = Boolean(
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
      );
      setIsFullscreen(isFs);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Body scroll lock during immersive fullscreen
  useEffect(() => {
    if (isFullscreen && typeof document !== 'undefined') {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isFullscreen]);

  // Timer states (60 seconds per question allocated in exam mode)
  const initialExamSeconds = questions.length * 60;
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(initialExamSeconds);
  const [timeElapsedSeconds, setTimeElapsedSeconds] = useState(0);
  const [isTimerPaused, setIsTimerPaused] = useState(false);

  const startTimeRef = useRef<string>(new Date().toISOString());

  const currentQ = questions[currentIndex];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(selectedAnswers).length;
  const markedCount = Object.values(markedForReview).filter(Boolean).length;
  const unansweredCount = totalQuestions - answeredCount;

  const handleSelectOption = useCallback((key: ExerciseOptionKey) => {
    if (!currentQ) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQ.id]: key,
    }));
  }, [currentQ]);

  const handleClearOption = useCallback(() => {
    if (!currentQ) return;
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQ.id];
      return next;
    });
    setShowPracticeAnswer((prev) => ({
      ...prev,
      [currentQ.id]: false,
    }));
  }, [currentQ]);

  const handleToggleMarkForReview = useCallback(() => {
    if (!currentQ) return;
    setMarkedForReview((prev) => ({
      ...prev,
      [currentQ.id]: !prev[currentQ.id],
    }));
  }, [currentQ]);

  const handleTogglePracticeAnswer = useCallback(() => {
    if (!currentQ) return;
    setShowPracticeAnswer((prev) => ({
      ...prev,
      [currentQ.id]: !prev[currentQ.id],
    }));
  }, [currentQ]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, totalQuestions]);

  const handleFinalSubmit = useCallback(() => {
    const completedAt = new Date().toISOString();
    const timeSpent = timeElapsedSeconds;

    const attempt = calculateAttemptMetrics({
      chapterNumber,
      chapterId,
      chapterTitle,
      unitNumber,
      unitTitle,
      mode,
      questions,
      selectedAnswers,
      markedForReview,
      startedAt: startTimeRef.current,
      completedAt,
      timeSpentSeconds: timeSpent,
      isCustomSubset,
    });

    saveExerciseAttempt(attempt);
    onComplete(attempt);
  }, [
    chapterNumber,
    chapterId,
    chapterTitle,
    unitNumber,
    unitTitle,
    mode,
    questions,
    selectedAnswers,
    markedForReview,
    timeElapsedSeconds,
    isCustomSubset,
    onComplete,
  ]);

  // Timer tick effect
  useEffect(() => {
    if (isTimerPaused) return;

    const timer = setInterval(() => {
      setTimeElapsedSeconds((prev) => prev + 1);

      if (mode === 'exam') {
        setTimeRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleFinalSubmit();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerPaused, mode, handleFinalSubmit]);

  // Keyboard Shortcuts Listener (silent background capability)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        showSubmitModal ||
        showPaletteModal ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === '1' || key === 'a') {
        e.preventDefault();
        handleSelectOption('a');
      } else if (key === '2' || key === 'b') {
        e.preventDefault();
        handleSelectOption('b');
      } else if (key === '3') {
        e.preventDefault();
        handleSelectOption('c');
      } else if (key === '4' || key === 'd') {
        e.preventDefault();
        handleSelectOption('d');
      } else if (key === 'backspace' || key === 'delete') {
        e.preventDefault();
        handleClearOption();
      } else if (key === 'c') {
        e.preventDefault();
        if (selectedAnswers[currentQ?.id]) {
          handleClearOption();
        } else {
          handleSelectOption('c');
        }
      } else if (key === 'arrowright' || key === 'enter') {
        e.preventDefault();
        if (currentIndex < totalQuestions - 1) {
          handleNext();
        } else {
          setShowSubmitModal(true);
        }
      } else if (key === 'arrowleft') {
        e.preventDefault();
        if (currentIndex > 0) {
          handlePrev();
        }
      } else if (key === 'm' || key === 'r') {
        e.preventDefault();
        handleToggleMarkForReview();
      } else if (key === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showSubmitModal,
    showPaletteModal,
    currentIndex,
    totalQuestions,
    currentQ,
    selectedAnswers,
    handleSelectOption,
    handleNext,
    handlePrev,
    handleToggleMarkForReview,
    handleClearOption,
    toggleFullscreen,
  ]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const isCurrentMarked = Boolean(markedForReview[currentQ?.id]);
  const currentSelectedOption = selectedAnswers[currentQ?.id];
  const isPracticeAnswerVisible = Boolean(showPracticeAnswer[currentQ?.id]);
  const progressPercentage = totalQuestions > 0 ? Math.round(((currentIndex + 1) / totalQuestions) * 100) : 0;
  const displayUnitTitle = unitTitle || currentQ?.unitTitle;

  const content = (
    <div
      className={cn(
        'flex flex-col select-none transition-all duration-300',
        isFullscreen
          ? 'fixed inset-0 z-[999999] w-screen h-screen overflow-y-auto bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-6 lg:p-8 gap-5'
          : 'min-h-[calc(100vh-5rem)] max-w-6xl mx-auto px-4 py-5 gap-5'
      )}
    >
      {/* Sleek, Glassy Minimalist Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_8px_30px_rgb(0,0,0,0.03)] dark:shadow-[0_12px_40px_rgb(0,0,0,0.4)] backdrop-blur-2xl">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-black/[0.04] text-zinc-700 dark:bg-white/[0.08] dark:text-zinc-300 border border-black/[0.04] dark:border-white/[0.06]">
              Ch {chapterNumber}
            </span>
            {displayUnitTitle && (
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 truncate max-w-xs">
                {displayUnitTitle}
              </span>
            )}
            <span
              className={cn(
                'text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider border',
                mode === 'exam'
                  ? 'bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300'
                  : 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
              )}
            >
              {mode === 'exam' ? 'Exam' : 'Practice'}
            </span>
          </div>
          <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate">
            {chapterTitle}
          </h2>
        </div>

        {/* Minimal Actions & Timer */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end shrink-0">
          {/* Streamlined Timer */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.04]">
            <Clock className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
            <span className="font-mono text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {formatTime(mode === 'exam' ? timeRemainingSeconds : timeElapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setIsTimerPaused(!isTimerPaused)}
              className="p-0.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer swiftui-press active:scale-[0.9]"
              title={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
              aria-label={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
            >
              {isTimerPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            </button>
          </div>

          {/* Fullscreen Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
            className={cn(
              'flex items-center gap-1.5 rounded-full min-h-[36px] px-3 swiftui-press active:scale-[0.97] transition-all',
              isFullscreen
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 shadow-sm'
                : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
            )}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline text-xs font-medium">
              {isFullscreen ? 'Exit' : 'Fullscreen'}
            </span>
          </Button>

          {/* Palette Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (window.innerWidth >= 1024) {
                setShowDesktopPalette((prev) => !prev);
              } else {
                setShowPaletteModal(true);
              }
            }}
            className={cn(
              'flex items-center gap-1.5 rounded-full min-h-[36px] px-3 swiftui-press active:scale-[0.97]',
              showDesktopPalette && 'lg:bg-black/[0.03] dark:lg:bg-white/[0.05]'
            )}
            title="Toggle Question Palette"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              {totalQuestions > 0 ? currentIndex + 1 : 0}/{totalQuestions}
            </span>
          </Button>

          {/* Submit Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowSubmitModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold shadow-sm rounded-full min-h-[36px] px-4 swiftui-press active:scale-[0.97]"
          >
            Submit
          </Button>

          {/* Exit Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onExit}
            className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-full min-h-[36px] px-2.5"
            title="Exit exercise without saving"
          >
            Exit
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Question Card & Controls */}
        <div
          className={cn(
            'flex flex-col gap-4 transition-all duration-300',
            showDesktopPalette ? 'lg:col-span-8' : 'lg:col-span-12'
          )}
        >
          <Card className="p-5 sm:p-7 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-zinc-900/70 shadow-[0_8px_30px_rgb(0,0,0,0.03)] dark:shadow-[0_12px_40px_rgb(0,0,0,0.4)] backdrop-blur-2xl">
            {/* Minimal Progress Bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1.5 font-medium">
                <span>
                  Progress: {totalQuestions > 0 ? currentIndex + 1 : 0} of {totalQuestions}
                </span>
                <span>{progressPercentage}% Complete</span>
              </div>
              <div className="w-full h-1.5 bg-black/[0.04] dark:bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full bg-zinc-900 dark:bg-zinc-100 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Question Header & Mark for Review */}
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-black/[0.04] dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                  Question {currentIndex + 1}
                </span>
                {currentQ.unitTitle && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                    • {currentQ.unitTitle}
                  </span>
                )}
              </div>

              {/* Mark for Review Button */}
              <button
                type="button"
                onClick={handleToggleMarkForReview}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer border swiftui-press active:scale-[0.96]',
                  isCurrentMarked
                    ? 'bg-amber-500/15 text-amber-900 border-amber-500/30 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700/70'
                    : 'bg-black/[0.03] hover:bg-black/[0.06] dark:bg-white/[0.05] dark:hover:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 border-black/[0.04] dark:border-white/[0.06]'
                )}
                title={isCurrentMarked ? 'Unmark Question' : 'Mark Question for Review'}
              >
                <Bookmark className={cn('w-3.5 h-3.5', isCurrentMarked && 'fill-current')} />
                <span>{isCurrentMarked ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>
            </div>

            {/* Vector Graph Illustration if applicable */}
            <QuestionGraphVisualizer question={currentQ} />

            {/* Context Box (Tables, Schedules, Case Details) */}
            {currentQ.context && currentQ.context.trim() && !/test your knowledge/i.test(currentQ.context) && !/multiple choice/i.test(currentQ.context) && (
              <div className="mb-4">
                <MathText text={currentQ.context} block />
              </div>
            )}

            {/* Question Text Prompt */}
            <div className="text-base sm:text-lg font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed mb-5">
              <MathText text={currentQ.questionText} />
            </div>

            {/* Minimal, Decluttered Options */}
            <div className="flex flex-col gap-2.5">
              {currentQ.options.map((option) => {
                const isSelected = currentSelectedOption === option.key;

                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => handleSelectOption(option.key)}
                    className={cn(
                      'group flex items-center justify-between gap-3.5 p-3.5 sm:p-4 min-h-[50px] rounded-2xl border text-left transition-all duration-150 cursor-pointer text-sm leading-snug swiftui-press active:scale-[0.98]',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 focus-visible:ring-offset-2',
                      isSelected
                        ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-100 dark:bg-zinc-800/95 text-zinc-950 dark:text-white font-medium ring-1 ring-zinc-900 dark:ring-zinc-100 shadow-sm'
                        : 'border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]'
                    )}
                  >
                    <div className="flex items-start gap-3 flex-1">
                      <span
                        className={cn(
                          'flex items-center justify-center w-7 h-7 rounded-xl text-xs font-bold uppercase shrink-0 transition-colors',
                          isSelected
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                            : 'bg-black/[0.04] text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-400 group-hover:bg-black/[0.07] dark:group-hover:bg-white/[0.1]'
                        )}
                      >
                        {option.key}
                      </span>
                      <span className="flex-1 mt-0.5">
                        <MathText text={option.text} />
                      </span>
                    </div>

                    {isSelected && (
                      <span className="p-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Practice Mode Instant Explanation Box */}
            {mode === 'practice' && (
              <div className="mt-5 pt-4 border-t border-black/[0.04] dark:border-white/[0.06] flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTogglePracticeAnswer}
                    disabled={!currentSelectedOption}
                    className="flex items-center gap-1.5 rounded-full"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isPracticeAnswerVisible ? 'Hide Explanation' : 'Check Answer & Explanation'}</span>
                  </Button>
                </div>

                {isPracticeAnswerVisible && (
                  <div
                    className={cn(
                      'p-4 rounded-2xl border text-xs leading-relaxed transition-all duration-200',
                      currentSelectedOption?.toLowerCase() === currentQ.correctOption.toLowerCase()
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                    )}
                  >
                    <div className="flex items-center gap-2 font-bold mb-1.5 text-sm">
                      {currentSelectedOption?.toLowerCase() === currentQ.correctOption.toLowerCase() ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>Correct Answer!</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          <span>Official Answer is ({currentQ.correctOption.toUpperCase()})</span>
                        </>
                      )}
                    </div>
                    <div className="mt-2 text-zinc-800 dark:text-zinc-200">
                      <MathText text={currentQ.explanation} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Bottom Action Navigation Toolbar */}
          <div className="flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.3)] backdrop-blur-2xl">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="flex items-center gap-1.5 rounded-full min-h-[40px] px-4 font-medium swiftui-press active:scale-[0.97]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearOption}
              disabled={!currentSelectedOption}
              className="text-xs text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-full"
            >
              Clear
            </Button>

            {currentIndex < totalQuestions - 1 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleNext}
                className="flex items-center gap-1.5 font-semibold rounded-full min-h-[40px] px-5 swiftui-press active:scale-[0.97]"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowSubmitModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 text-white flex items-center gap-1.5 font-semibold rounded-full min-h-[40px] px-5 swiftui-press active:scale-[0.97]"
              >
                <span>Submit</span>
              </Button>
            )}
          </div>
        </div>

        {/* Right Column: Desktop Collapsible Question Palette */}
        {showDesktopPalette && (
          <div className="hidden lg:block lg:col-span-4">
            <Card className="p-4 sm:p-5 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-zinc-900/70 shadow-[0_8px_30px_rgb(0,0,0,0.03)] dark:shadow-[0_12px_40px_rgb(0,0,0,0.4)] backdrop-blur-2xl sticky top-24">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-black/[0.04] dark:border-white/[0.06]">
                <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Palette
                </h3>
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  {answeredCount}/{totalQuestions}
                </span>
              </div>

              <QuestionPalette
                questions={questions}
                currentIndex={currentIndex}
                selectedAnswers={selectedAnswers}
                markedForReview={markedForReview}
                onSelectQuestion={(idx) => setCurrentIndex(idx)}
              />
            </Card>
          </div>
        )}
      </div>

      {/* Mobile/Tablet Palette Modal */}
      {showPaletteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 sm:p-7 rounded-3xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.08] dark:border-white/10 shadow-2xl backdrop-blur-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-100 tracking-tight">
                Palette
              </h3>
              <button
                type="button"
                onClick={() => setShowPaletteModal(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-label="Close question palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <QuestionPalette
              questions={questions}
              currentIndex={currentIndex}
              selectedAnswers={selectedAnswers}
              markedForReview={markedForReview}
              onSelectQuestion={(idx) => {
                setCurrentIndex(idx);
                setShowPaletteModal(false);
              }}
            />

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPaletteModal(false)}
              className="w-full mt-1 rounded-full min-h-[40px]"
            >
              Close
            </Button>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 sm:p-7 rounded-3xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.08] dark:border-white/10 shadow-2xl backdrop-blur-2xl flex flex-col gap-4">
            <div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                Submit Exercise
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Here is your current progress summary:
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] text-center">
              <div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {answeredCount}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                  Answered
                </div>
              </div>
              <div>
                <div className="text-xl font-bold text-amber-600 dark:text-amber-400">
                  {markedCount}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                  Marked
                </div>
              </div>
              <div>
                <div className="text-xl font-bold text-zinc-600 dark:text-zinc-400">
                  {unansweredCount}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                  Unanswered
                </div>
              </div>
            </div>

            {markedCount > 0 && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 p-3 rounded-2xl border border-amber-500/20">
                You have <strong>{markedCount}</strong> questions marked for review.
              </p>
            )}

            {unansweredCount > 0 && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 bg-black/[0.03] dark:bg-white/[0.05] p-3 rounded-2xl border border-black/[0.06] dark:border-white/[0.08]">
                You have <strong>{unansweredCount}</strong> unattempted questions.
              </p>
            )}

            <div className="flex items-center gap-3 mt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setShowSubmitModal(false)}
                className="flex-1 rounded-full min-h-[44px]"
              >
                Keep Testing
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setShowSubmitModal(false);
                  handleFinalSubmit();
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-full min-h-[44px]"
              >
                Confirm & Submit
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isFullscreen && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }

  return content;
};
