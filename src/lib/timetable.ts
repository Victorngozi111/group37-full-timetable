export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
export const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level"] as const;
export const DEMO_LECTURERS = [
  "Dr. Amara Okafor",
  "Dr. Femi Adebayo",
  "Dr. Ifeoma Nnadi",
] as const;

export type Day = (typeof DAYS)[number];
export type Level = (typeof LEVELS)[number];
export type ConflictReason = "venue" | "lecturer" | "level";

export interface TimetableDraft {
  course: string;
  level: Level;
  lecturer: string;
  day: Day;
  startTime: string;
  endTime: string;
  venue: string;
}

export interface TimetableEntry extends TimetableDraft {
  id: string;
  published: boolean;
}

export interface TimetableConflict {
  entry: TimetableEntry;
  reasons: ConflictReason[];
}

export interface ScheduleSuggestion {
  kind: "venue" | "time";
  label: string;
  venue?: string;
  startTime?: string;
  endTime?: string;
}

const SEEDED_CLASSES: TimetableEntry[] = [
  {
    id: "demo-csc-201",
    course: "CSC 201",
    level: "200 Level",
    lecturer: DEMO_LECTURERS[0],
    day: "Tuesday",
    startTime: "10:00",
    endTime: "12:00",
    venue: "1K Hall",
    published: true,
  },
];

export const INITIAL_DRAFT: TimetableDraft = {
  course: "CSC 301",
  level: "300 Level",
  lecturer: DEMO_LECTURERS[1],
  day: "Tuesday",
  startTime: "10:00",
  endTime: "12:00",
  venue: "1K Hall",
};

export function createInitialTimetable(): TimetableEntry[] {
  return SEEDED_CLASSES.map((entry) => ({ ...entry }));
}

export function getTimeValidationError(startTime: string, endTime: string): string | null {
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
    return "Enter a valid start and end time.";
  }

  if (minutesFromTime(endTime) <= minutesFromTime(startTime)) {
    return "End time must be later than start time.";
  }

  return null;
}

export function findConflicts(
  draft: TimetableDraft,
  entries: TimetableEntry[],
): TimetableConflict[] {
  if (getTimeValidationError(draft.startTime, draft.endTime)) return [];

  const start = minutesFromTime(draft.startTime);
  const end = minutesFromTime(draft.endTime);

  return entries.flatMap((entry) => {
    if (entry.day !== draft.day) return [];

    const overlaps = start < minutesFromTime(entry.endTime) && end > minutesFromTime(entry.startTime);
    if (!overlaps) return [];

    const reasons: ConflictReason[] = [];
    if (entry.venue === draft.venue) reasons.push("venue");
    if (entry.lecturer === draft.lecturer) reasons.push("lecturer");
    if (entry.level === draft.level) reasons.push("level");

    return reasons.length > 0 ? [{ entry, reasons }] : [];
  });
}

export function getScheduleSuggestions(
  draft: TimetableDraft,
  entries: TimetableEntry[],
): ScheduleSuggestion[] {
  if (getTimeValidationError(draft.startTime, draft.endTime)) return [];

  const suggestions: ScheduleSuggestion[] = [];
  const rooms = ["Lecture Room B", "Lecture Room C", "1K Hall"];
  const availableRoom = rooms.find(
    (venue) => venue !== draft.venue && findConflicts({ ...draft, venue }, entries).length === 0,
  );

  if (availableRoom) {
    suggestions.push({ kind: "venue", venue: availableRoom, label: availableRoom });
  }

  const duration = minutesFromTime(draft.endTime) - minutesFromTime(draft.startTime);
  // Prefer standard slots. A gap can also begin as soon as a booking ends.
  const starts = new Set(["08:00", "12:00", "14:00", "16:00"]);
  for (const entry of entries.filter((item) => item.day === draft.day).sort(
    (a, b) => a.endTime.localeCompare(b.endTime),
  )) {
    if (minutesFromTime(entry.endTime) >= GRID_START_MINUTES) starts.add(entry.endTime);
  }
  const availableStart = [...starts].find((startTime) => {
    const endMinutes = minutesFromTime(startTime) + duration;
    if (endMinutes > GRID_END_MINUTES) return false;
    const endTime = timeFromMinutes(endMinutes);
    return (
      (startTime !== draft.startTime || endTime !== draft.endTime) &&
      findConflicts({ ...draft, startTime, endTime }, entries).length === 0
    );
  });

  if (availableStart) {
    const endTime = timeFromMinutes(minutesFromTime(availableStart) + duration);
    suggestions.push({
      kind: "time",
      startTime: availableStart,
      endTime,
      label: `${draft.day}, ${formatTime(availableStart)}–${formatTime(endTime)}`,
    });
  }

  return suggestions;
}

export function isTimetableEntryList(value: unknown): value is TimetableEntry[] {
  return (
    Array.isArray(value) &&
    value.every((candidate) => {
      if (typeof candidate !== "object" || candidate === null) return false;
      const entry = candidate as Record<string, unknown>;
      return (
        typeof entry["id"] === "string" &&
        typeof entry["course"] === "string" &&
        LEVELS.includes(entry["level"] as Level) &&
        typeof entry["lecturer"] === "string" &&
        DAYS.includes(entry["day"] as Day) &&
        typeof entry["startTime"] === "string" &&
        typeof entry["endTime"] === "string" &&
        getTimeValidationError(entry["startTime"], entry["endTime"]) === null &&
        typeof entry["venue"] === "string" &&
        typeof entry["published"] === "boolean"
      );
    })
  );
}

export function formatTime(time: string): string {
  const [hourPart = "", minutePart = ""] = time.split(":");
  const hour = Number(hourPart);
  if (!Number.isInteger(hour) || minutePart.length !== 2) return time;
  const period = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${minutePart} ${period}`;
}

export function minutesFromTime(time: string): number {
  const [hourPart = "0", minutePart = "0"] = time.split(":");
  return Number(hourPart) * 60 + Number(minutePart);
}

function timeFromMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const remainder = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${remainder}`;
}

export const GRID_START_MINUTES = 8 * 60;
export const GRID_END_MINUTES = 18 * 60;
export const GRID_SLOT_MINUTES = 60;

export interface GridRange {
  startMinutes: number;
  endMinutes: number;
}

export interface PositionedEntry {
  entry: TimetableEntry;
  lane: number;
  lanes: number;
}

export function getGridRange(entries: TimetableEntry[]): GridRange {
  let startMinutes = GRID_START_MINUTES;
  let endMinutes = GRID_END_MINUTES;

  for (const entry of entries) {
    const start = minutesFromTime(entry.startTime);
    const end = minutesFromTime(entry.endTime);
    if (start < startMinutes) startMinutes = Math.floor(start / GRID_SLOT_MINUTES) * GRID_SLOT_MINUTES;
    if (end > endMinutes) endMinutes = Math.ceil(end / GRID_SLOT_MINUTES) * GRID_SLOT_MINUTES;
  }

  return { startMinutes, endMinutes };
}

export function layoutDay(entries: TimetableEntry[]): PositionedEntry[] {
  const sorted = [...entries].sort(
    (a, b) =>
      minutesFromTime(a.startTime) - minutesFromTime(b.startTime) ||
      minutesFromTime(a.endTime) - minutesFromTime(b.endTime),
  );

  const positioned: PositionedEntry[] = [];
  let cluster: { entry: TimetableEntry; lane: number }[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    const lanes = cluster.reduce((widest, item) => Math.max(widest, item.lane + 1), 0);
    for (const item of cluster) positioned.push({ entry: item.entry, lane: item.lane, lanes });
    cluster = [];
    clusterEnd = -1;
  };

  for (const entry of sorted) {
    const start = minutesFromTime(entry.startTime);
    const end = minutesFromTime(entry.endTime);

    if (cluster.length > 0 && start >= clusterEnd) closeCluster();

    let lane = 0;
    while (cluster.some((item) => item.lane === lane && minutesFromTime(item.entry.endTime) > start)) {
      lane += 1;
    }

    cluster.push({ entry, lane });
    clusterEnd = Math.max(clusterEnd, end);
  }

  closeCluster();

  return positioned;
}

export function findClashingEntryIds(entries: TimetableEntry[]): string[] {
  const ids = new Set<string>();

  for (let index = 0; index < entries.length; index += 1) {
    const left = entries[index];
    if (!left) continue;

    for (let other = index + 1; other < entries.length; other += 1) {
      const right = entries[other];
      if (!right || left.day !== right.day) continue;

      const overlaps =
        minutesFromTime(left.startTime) < minutesFromTime(right.endTime) &&
        minutesFromTime(left.endTime) > minutesFromTime(right.startTime);
      if (!overlaps) continue;

      if (left.venue === right.venue || left.lecturer === right.lecturer || left.level === right.level) {
        ids.add(left.id);
        ids.add(right.id);
      }
    }
  }

  return [...ids];
}

export function formatMinutes(minutes: number): string {
  return formatTime(timeFromMinutes(minutes));
}