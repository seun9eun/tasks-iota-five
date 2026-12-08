import React, { useState } from 'react';
import { GoogleTask } from '../types';
import { getTaskRemaining, isTaskOverdue, formatTaskDueDate } from '../utils/dateUtils';
import { CircleDot, ChevronDown, Edit2, CheckCircle2, Circle } from 'lucide-react';

interface InProgressTrayProps {
  tasks: GoogleTask[];
  onToggleInProgress: (task: GoogleTask) => void;
  onToggleComplete: (task: GoogleTask) => void;
  onEditTaskClick: (task: GoogleTask) => void;
}

/**
 * Work that is under way, kept apart from the dated lists. It is a different
 * kind of thing from "this week's tasks": it belongs to no day, and its due
 * date has usually already gone by. Closed by default, because two rows fill a
 * phone and this sits above everything else.
 */
export const InProgressTray: React.FC<InProgressTrayProps> = ({
  tasks,
  onToggleInProgress,
  onToggleComplete,
  onEditTaskClick,
}) => {
  const [open, setOpen] = useState(false);

  if (tasks.length === 0) return null;

  // Still open first, and among those the overdue ones; finished work last.
  const rows = [...tasks].sort((a, b) => {
    const doneA = a.status === 'completed' ? 1 : 0;
    const doneB = b.status === 'completed' ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;
    return Number(isTaskOverdue(b)) - Number(isTaskOverdue(a));
  });

  const renderTitle = (task: GoogleTask) => {
    const match = task.title.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (!match) return task.title;
    return (
      <>
        <span className="text-[10px] font-bold text-violet-700 bg-violet-100 px-1.5 py-0.5 rounded mr-1.5 align-middle">
          {match[1]}
        </span>
        {match[2]}
      </>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-violet-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3.5 py-2.5 text-left cursor-pointer hover:bg-violet-50/60 transition"
        aria-expanded={open}
      >
        <CircleDot className="w-4 h-4 text-violet-500 shrink-0" />
        <span className="text-xs font-bold text-violet-900">진행중 ({rows.length})</span>
        <span className="text-[11px] text-slate-400 truncate min-w-0 hidden sm:inline">
          손은 댔지만 아직 끝나지 않은 일
        </span>
        <span className="flex-1" />
        <ChevronDown
          className={`w-4 h-4 text-violet-400 transition-transform shrink-0 ${
            open ? '' : '-rotate-90'
          }`}
        />
      </button>

      {open && (
        <ul className="border-t border-violet-100 divide-y divide-slate-100">
          {rows.map((task) => {
            const isCompleted = task.status === 'completed';
            const remaining = getTaskRemaining(task);
            const overdue = isTaskOverdue(task);
            const due = formatTaskDueDate(task.due);
            return (
              <li key={task.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                <span
                  className={`w-[3px] self-stretch rounded-full shrink-0 ${
                    overdue ? 'bg-amber-400' : 'bg-violet-400'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-xs font-bold leading-snug break-words ${
                      isCompleted ? 'line-through text-slate-400' : 'text-slate-800'
                    }`}
                  >
                    {renderTitle(task)}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                    {isCompleted ? (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        완료됨
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          overdue
                            ? 'text-amber-800 bg-amber-50'
                            : 'text-slate-500 bg-slate-100'
                        }`}
                      >
                        {due.text}
                      </span>
                    )}
                    {remaining && (
                      <span className="text-[10px] font-semibold text-violet-700">
                        남은 것 · {remaining}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditTaskClick(task)}
                    className="p-1 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition cursor-pointer"
                    title="수정"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleInProgress(task)}
                    className="p-1 text-violet-500 hover:text-violet-800 rounded-lg hover:bg-violet-50 transition cursor-pointer"
                    title="진행중 표시 해제"
                  >
                    <CircleDot className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleComplete(task)}
                    className="p-1 cursor-pointer"
                    title={isCompleted ? '미완료로 변경' : '완료로 표시'}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-[18px] h-[18px] text-emerald-600" />
                    ) : (
                      <Circle className="w-[18px] h-[18px] text-slate-300 hover:text-blue-600" />
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
