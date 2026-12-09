import { AlertTriangle } from "lucide-react";

import {
  DAYS,
  GRID_SLOT_MINUTES,
  findClashingEntryIds,
  formatMinutes,
  formatTime,
  getGridRange,
  layoutDay,
  minutesFromTime,
  type Day,
  type GridRange,
  type TimetableEntry,
} from "@/lib/timetable";

const SLOT_HEIGHT = 56;

export function WeekGrid({ entries, emptyMessage }: { entries: TimetableEntry[]; emptyMessage: string }) {
  if (entries.length === 0) {
    return (
      <div className="mt-5 border-y border-border py-8 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  const range = getGridRange(entries);
  const slots = Math.max(1, (range.endMinutes - range.startMinutes) / GRID_SLOT_MINUTES);
  const clashIds = new Set(findClashingEntryIds(entries));

  return (
    <div className="mt-5 overflow-x-auto pb-1">
      <div className="min-w-[46rem]">
        <div className="grid grid-cols-[4rem_repeat(5,minmax(0,1fr))]">
          <div aria-hidden="true" />
          {DAYS.map((day) => (
            <div
              key={day}
              className="border-b border-border pb-1.5 text-center text-xs font-semibold tracking-wide text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>
        <div
          className="grid grid-cols-[4rem_repeat(5,minmax(0,1fr))]"
          style={{ height: `${slots * SLOT_HEIGHT}px` }}
        >
          <div aria-hidden="true" className="relative">
            {Array.from({ length: slots + 1 }, (_, index) => (
              <span
                key={index}
                className={`absolute right-1.5 text-[10px] text-muted-foreground ${
                  index === 0 ? "" : "-translate-y-1/2"
                }`}
                style={{ top: `${(index / slots) * 100}%` }}
              >
                {formatMinutes(range.startMinutes + index * GRID_SLOT_MINUTES)}
              </span>
            ))}
          </div>
          {DAYS.map((day) => (
            <DayColumn
              key={day}
              day={day}
              entries={entries.filter((entry) => entry.day === day)}
              range={range}
              slots={slots}
              clashIds={clashIds}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DayColumn({
  day,
  entries,
  range,
  slots,
  clashIds,
}: {
  day: Day;
  entries: TimetableEntry[];
  range: GridRange;
  slots: number;
  clashIds: Set<string>;
}) {
  const span = range.endMinutes - range.startMinutes;
  const positioned = layoutDay(entries);
  const clashing = entries.some((entry) => clashIds.has(entry.id));

  return (
    <div
      aria-label={`${day} classes`}
      className={`relative border-l border-border ${day === "Friday" ? "border-r" : ""} ${
        clashing ? "bg-danger-soft/40" : ""
      }`}
    >
      {Array.from({ length: slots - 1 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-border/60"
          style={{ top: `${((index + 1) / slots) * 100}%` }}
        />
      ))}
      {positioned.map(({ entry, lane, lanes }) => {
        const start = minutesFromTime(entry.startTime);
        const end = minutesFromTime(entry.endTime);
        const clash = clashIds.has(entry.id);

        return (
          <article
            key={entry.id}
            title={`${entry.course} · ${entry.day} ${formatTime(entry.startTime)}–${formatTime(entry.endTime)} · ${entry.venue} · ${entry.lecturer}`}
            className={`absolute overflow-hidden rounded-sm border px-1.5 py-1 text-[10px] leading-tight ${
              clash ? "grid-slot-clash" : entry.published ? "grid-slot-published" : "grid-slot-draft"
            }`}
            style={{
              top: `${((start - range.startMinutes) / span) * 100}%`,
              height: `${((end - start) / span) * 100}%`,
              left: `calc(${(lane / lanes) * 100}% + 2px)`,
              width: `calc(${(1 / lanes) * 100}% - 4px)`,
            }}
          >
            <p className="truncate font-semibold text-foreground">{entry.course}</p>
            <p className="truncate text-muted-foreground">
              {formatTime(entry.startTime)}–{formatTime(entry.endTime)}
            </p>
            <p className="truncate text-muted-foreground">{entry.venue}</p>
            {clash && (
              <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-destructive">
                <AlertTriangle aria-hidden="true" className="size-3" />
                Clash
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
