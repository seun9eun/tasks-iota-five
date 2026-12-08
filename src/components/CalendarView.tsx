import React, { useRef, useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { GoogleCalendarEvent, GoogleTask, GoogleCalendarListEntry, TASK_EVENT_ID_PREFIX } from '../types';
import { getKoreaTodayYYYYMMDD } from '../utils/dateUtils';
import { CheckSquare, Square, CheckCircle2, X, CalendarDays } from 'lucide-react';

/** One row of the day sheet: a calendar event or a task marker, as FullCalendar holds it. */
interface DaySheetRow {
  key: string;
  time: string;
  title: string;
  color: string;
  task?: GoogleTask;
  fcEvent: any;
}

interface CalendarViewProps {
  events: GoogleCalendarEvent[];
  tasks: GoogleTask[];
  calendars?: GoogleCalendarListEntry[];
  onToggleTaskComplete: (task: GoogleTask) => void;
  onEventReceiveFromTask: (title: string, startISO: string, endISO: string, taskId?: string) => void;
  onEventChangeTime: (eventId: string, newStartISO: string, newEndISO: string) => void;
  onEventClick: (event: GoogleCalendarEvent) => void;
  onDateSelect: (startISO: string, endISO: string) => void;
  onEditTaskClick?: (task: GoogleTask) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  calendars = [],
  onToggleTaskComplete,
  onEventReceiveFromTask,
  onEventChangeTime,
  onEventClick,
  onDateSelect,
  onEditTaskClick,
}) => {
  const calendarRef = useRef<any>(null);

  // A day whose "+N more" was clicked. The built-in popover is a few hundred
  // pixels wide and anchored to the cell, which on a busy day is unreadable;
  // this opens the whole day in the middle of the screen instead.
  const [daySheet, setDaySheet] = useState<{ date: Date; rows: DaySheetRow[] } | null>(null);

  useEffect(() => {
    if (!daySheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDaySheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [daySheet]);

  /** Opening an event is the same whether it was clicked in the grid or the day sheet. */
  const openFcEvent = (fcEvent: any) => {
    const isTask = fcEvent.extendedProps?.isTask;
    const rawTask = fcEvent.extendedProps?.rawTask as GoogleTask | undefined;

    if (isTask && rawTask && onEditTaskClick) {
      onEditTaskClick(rawTask);
      return;
    }

    const raw = fcEvent.extendedProps?.rawGoogleEvent as GoogleCalendarEvent;
    if (raw) {
      onEventClick(raw);
    } else {
      onEventClick({
        id: fcEvent.id,
        summary: fcEvent.title,
        start: { dateTime: fcEvent.startStr },
        end: { dateTime: fcEvent.endStr },
        description: fcEvent.extendedProps?.description,
        location: fcEvent.extendedProps?.location,
      });
    }
  };

  // Helper map for calendar colors
  const calMap = new Map<string, GoogleCalendarListEntry>();
  calendars.forEach((c) => calMap.set(c.id, c));

  // Track task IDs already present in events
  const scheduledTaskIds = new Set(
    events
      .map((ev) => (ev as any).taskId)
      .filter(Boolean)
  );

  // 1. Format regular Calendar Events (and those linked to Tasks)
  const formattedCalendarEvents = events.map((ev) => {
    const startStr = ev.start.dateTime || ev.start.date || new Date().toISOString();
    const endStr =
      ev.end.dateTime || ev.end.date || new Date(new Date(startStr).getTime() + 3600000).toISOString();
    const isAllDay = !ev.start.dateTime && !!ev.start.date;

    const linkedTaskId = (ev as any).taskId;
    const linkedTask = linkedTaskId ? tasks.find((t) => t.id === linkedTaskId) : null;

    const isTask = !!linkedTask;
    const isCompleted = linkedTask?.status === 'completed';

    // Determine calendar color
    const calId = ev.calendarId || 'primary';
    const calInfo = calMap.get(calId);
    const eventColor = ev.backgroundColor || calInfo?.backgroundColor || '#3b82f6';

    return {
      id: ev.id,
      title: ev.summary,
      start: startStr,
      end: endStr,
      allDay: isAllDay,
      backgroundColor: isTask ? (isCompleted ? '#10b981' : '#3b82f6') : eventColor,
      borderColor: isTask ? (isCompleted ? '#10b981' : '#3b82f6') : eventColor,
      textColor: '#1e293b',
      extendedProps: {
        rawGoogleEvent: ev,
        isTask,
        rawTask: linkedTask,
        description: ev.description,
        location: ev.location,
        calendarSummary: calInfo?.summary,
      },
    };
  });

  // 2. Format Tasks with due dates that are NOT yet scheduled on calendar slots
  const unlinkedTaskEvents = tasks
    .filter((task) => task.due && !scheduledTaskIds.has(task.id))
    .map((task) => {
      const isCompleted = task.status === 'completed';
      // Normalize due date to YYYY-MM-DD string to ensure exact day matching regardless of browser timezone
      const dueDayStr = getKoreaTodayYYYYMMDD(task.due);

      return {
        id: `${TASK_EVENT_ID_PREFIX}${task.id}`,
        title: task.title,
        start: dueDayStr,
        allDay: true,
        backgroundColor: isCompleted ? '#22c55e' : '#a855f7',
        borderColor: isCompleted ? '#22c55e' : '#a855f7',
        textColor: '#1e293b',
        extendedProps: {
          isTask: true,
          rawTask: task,
          description: task.notes,
        },
      };
    });

  const allFormattedEvents = [...formattedCalendarEvents, ...unlinkedTaskEvents];

  return (
    <div className="flex-1 bg-white p-3.5 md:p-4 rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-full">
      <FullCalendar
        ref={calendarRef}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
        }}
        buttonText={{
          today: '오늘',
          month: '월간',
          week: '주간',
          day: '일간',
        }}
        locale="ko"
        timeZone="local"
        editable={true}
        droppable={true}
        selectable={true}
        selectMirror={true}
        dayMaxEvents={true}
        moreLinkClick={(info) => {
          const rows: DaySheetRow[] = info.allSegs.map((seg: any, i: number) => {
            const ev = seg.event;
            return {
              key: `${ev.id}-${i}`,
              time: ev.allDay
                ? '종일'
                : ev.start?.toLocaleTimeString('ko-KR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }) || '',
              title: ev.title,
              color: ev.backgroundColor || '#3b82f6',
              task: ev.extendedProps?.rawTask as GoogleTask | undefined,
              fcEvent: ev,
            };
          });
          setDaySheet({ date: info.date, rows });
          // FullCalendar opens its own anchored popover when this handler returns
          // nothing, and navigates when it returns a view name. A non-string
          // keeps both from happening, leaving only the sheet above.
          return true as unknown as string;
        }}
        height="100%"
        slotMinTime="06:00:00"
        slotMaxTime="23:00:00"
        events={allFormattedEvents}
        eventContent={(eventInfo) => {
          const isTask = eventInfo.event.extendedProps?.isTask;
          const rawTask = eventInfo.event.extendedProps?.rawTask as GoogleTask | undefined;
          const isCompleted = rawTask?.status === 'completed';

          if (isTask && rawTask) {
            return (
              <div className="flex items-center gap-1 px-0.5 py-0.5 overflow-hidden w-full text-xs font-semibold leading-tight">
                <span
                  className="w-[3px] h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: eventInfo.event.backgroundColor }}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleTaskComplete(rawTask);
                  }}
                  className="shrink-0 p-0.5 hover:scale-110 transition cursor-pointer"
                  title={isCompleted ? '미완료로 변경' : '완료로 변경'}
                >
                  {isCompleted ? (
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600 fill-emerald-100" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-500 hover:text-blue-600" />
                  )}
                </button>
                <span
                  className={`truncate ${
                    isCompleted ? 'line-through opacity-60 text-emerald-800' : ''
                  }`}
                >
                  [할일] {eventInfo.event.title}
                </span>
              </div>
            );
          }

          return (
            <div className="flex items-center gap-1 px-0.5 py-0.5 overflow-hidden w-full text-xs font-medium leading-tight">
              <span
                className="w-[3px] h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: eventInfo.event.backgroundColor }}
              />
              {eventInfo.timeText && (
                <span className="shrink-0 text-[10px] font-semibold text-slate-500 tabular-nums">
                  {eventInfo.timeText}
                </span>
              )}
              <span className="truncate text-slate-800">{eventInfo.event.title}</span>
            </div>
          );
        }}
        eventReceive={(info) => {
          const title = info.event.title;
          const startISO = info.event.startStr;
          let endISO = info.event.endStr;

          if (!endISO && info.event.start) {
            endISO = new Date(info.event.start.getTime() + 60 * 60 * 1000).toISOString();
          }

          const taskId = info.event.extendedProps?.taskId;
          info.event.remove();
          onEventReceiveFromTask(title, startISO, endISO, taskId);
        }}
        eventDrop={(info) => {
          const eventId = info.event.id;
          const startISO = info.event.startStr;
          let endISO = info.event.endStr;
          if (!endISO && info.event.start) {
            endISO = new Date(info.event.start.getTime() + 60 * 60 * 1000).toISOString();
          }
          onEventChangeTime(eventId, startISO, endISO);
        }}
        eventResize={(info) => {
          const eventId = info.event.id;
          const startISO = info.event.startStr;
          let endISO = info.event.endStr;
          if (!endISO && info.event.start) {
            endISO = new Date(info.event.start.getTime() + 60 * 60 * 1000).toISOString();
          }
          onEventChangeTime(eventId, startISO, endISO);
        }}
        eventClick={(info) => openFcEvent(info.event)}
        select={(info) => {
          onDateSelect(info.startStr, info.endStr);
        }}
      />

      {daySheet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setDaySheet(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="이 날짜의 일정"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-slate-500" />
                <h3 className="text-base font-bold text-slate-900">
                  {daySheet.date.toLocaleDateString('ko-KR', {
                    month: 'long',
                    day: 'numeric',
                    weekday: 'short',
                  })}
                </h3>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                  {daySheet.rows.length}건
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDaySheet(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="p-3 space-y-1.5">
              {daySheet.rows.map((row) => (
                <li key={row.key}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setDaySheet(null);
                      openFcEvent(row.fcEvent);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      setDaySheet(null);
                      openFcEvent(row.fcEvent);
                    }}
                    className="w-full flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-white text-left hover:bg-slate-50 transition cursor-pointer"
                  >
                    <span
                      className="w-[3px] self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="text-[11px] font-bold text-slate-500 w-12 shrink-0 tabular-nums">
                      {row.time}
                    </span>
                    <span
                      className={`flex-1 min-w-0 truncate text-sm font-semibold ${
                        row.task?.status === 'completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-800'
                      }`}
                    >
                      {row.title}
                    </span>
                    {row.task && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTaskComplete(row.task!);
                        }}
                        className="shrink-0 p-1 cursor-pointer"
                        title={row.task.status === 'completed' ? '미완료로 변경' : '완료로 변경'}
                      >
                        {row.task.status === 'completed' ? (
                          <CheckCircle2 className="w-[18px] h-[18px] text-emerald-600" />
                        ) : (
                          <Square className="w-[18px] h-[18px] text-slate-300" />
                        )}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
