import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  Clock3,
  GraduationCap,
  MapPin,
  RotateCcw,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WeekGrid } from "@/components/week-grid";
import {
  createInitialTimetable,
  DAYS,
  DEMO_LECTURERS,
  findConflicts,
  formatTime,
  getScheduleSuggestions,
  getTimeValidationError,
  INITIAL_DRAFT,
  isTimetableEntryList,
  LEVELS,
  type Level,
  type ScheduleSuggestion,
  type TimetableConflict,
  type TimetableDraft,
  type TimetableEntry,
} from "@/lib/timetable";

const STORAGE_KEY = "stmcds-timetable-v1";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "Campus Timetable Demo | DEP 201 Group 37",
      },
      {
        name: "description",
        content:
          "A fictional timetable management and conflict detection demo for DEP 201 Group 37, Faculty of Computing.",
      },
      {
        property: "og:title",
        content: "Campus Timetable Demo | DEP 201 Group 37",
      },
      {
        property: "og:description",
        content:
          "Review class bookings, resolve timetable clashes, and view published classes in the STMCDS demo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Screen = "officer" | "student" | "lecturer";

function Index() {
  const [screen, setScreen] = useState<Screen>("officer");
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() => createInitialTimetable());
  const [storageReady, setStorageReady] = useState(false);
  const [draft, setDraft] = useState<TimetableDraft>(() => ({ ...INITIAL_DRAFT }));
  const [conflicts, setConflicts] = useState<TimetableConflict[]>([]);
  const [suggestions, setSuggestions] = useState<ScheduleSuggestion[]>([]);
  const [timeError, setTimeError] = useState("");
  const [notice, setNotice] = useState("");
  const [savedDraftSignature, setSavedDraftSignature] = useState("");
  const [studentLevel, setStudentLevel] = useState<Level | "">("");
  const [lecturer, setLecturer] = useState<string>("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (isTimetableEntryList(parsed)) setTimetable(parsed);
      }
    } catch {
      // The in-memory seed remains usable if browser storage is unavailable or malformed.
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timetable));
    } catch {
      // Keep the preview usable if this browser blocks local storage.
    }
  }, [storageReady, timetable]);

  const draftSignature = JSON.stringify(draft);
  const publishedCount = timetable.filter((entry) => entry.published).length;
  const unpublishedCount = timetable.length - publishedCount;

  function updateDraft<Key extends keyof TimetableDraft>(key: Key, value: TimetableDraft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setConflicts([]);
    setSuggestions([]);
    setTimeError("");
    setNotice("");
  }

  function handleCheckAndSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalidTime = getTimeValidationError(draft.startTime, draft.endTime);
    if (invalidTime) {
      setTimeError(invalidTime);
      setConflicts([]);
      setSuggestions([]);
      setNotice("");
      return;
    }

    const cleanDraft = {
      ...draft,
      course: draft.course.trim().toUpperCase(),
      lecturer: draft.lecturer.trim(),
      venue: draft.venue.trim(),
    };
    const foundConflicts = findConflicts(cleanDraft, timetable);
    if (foundConflicts.length > 0) {
      setConflicts(foundConflicts);
      setSuggestions(getScheduleSuggestions(cleanDraft, timetable));
      setNotice("");
      return;
    }

    const entry: TimetableEntry = {
      ...cleanDraft,
      id: crypto.randomUUID(),
      published: false,
    };
    setTimetable((current) => [...current, entry]);
    setSavedDraftSignature(draftSignature);
    setConflicts([]);
    setSuggestions([]);
    setTimeError("");
    setNotice(`${entry.course} saved as a draft. Publish it to show it on the dashboards.`);
  }

  function applySuggestion(suggestion: ScheduleSuggestion) {
    setDraft((current) => ({
      ...current,
      ...(suggestion.venue ? { venue: suggestion.venue } : {}),
      ...(suggestion.startTime ? { startTime: suggestion.startTime } : {}),
      ...(suggestion.endTime ? { endTime: suggestion.endTime } : {}),
    }));
    setConflicts([]);
    setSuggestions([]);
    setNotice("Suggestion applied. The booking is not saved yet.");
    setSavedDraftSignature("");
  }

  function publishTimetable() {
    setTimetable((current) => current.map((entry) => ({ ...entry, published: true })));
    setNotice("Timetable published.");
  }

  function resetDemo() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Reset the current session even if browser storage is unavailable.
    }
    setTimetable(createInitialTimetable());
    setDraft({ ...INITIAL_DRAFT });
    setStudentLevel("");
    setLecturer("");
    setScreen("officer");
    setConflicts([]);
    setSuggestions([]);
    setTimeError("");
    setNotice("Demo reset to the original timetable.");
    setSavedDraftSignature("");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-7 sm:py-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-md bg-primary-foreground/10 text-accent sm:size-12">
              <CalendarClock aria-hidden="true" className="size-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-widest text-primary-foreground/75 sm:text-[11px]">
                DEP 201 · GROUP 37 · FACULTY OF COMPUTING
              </p>
              <h1 className="mt-0.5 font-display text-xl leading-tight sm:text-2xl">Campus Timetable</h1>
              <p className="max-w-[31rem] text-[11px] leading-4 text-primary-foreground/80 sm:text-xs">
                Find classes and prevent timetable clashes
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-primary-foreground/80">
              <span className="size-1.5 rounded-full bg-accent" /> DEMO MODE
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => { if (window.confirm("Reset the sample timetable and clear your changes in this browser?")) resetDemo(); }}
              className="h-8 border-primary-foreground/30 bg-transparent px-2.5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground sm:px-3"
            >
              <RotateCcw aria-hidden="true" />
              Reset Demo
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-12 pt-5 sm:px-7 sm:pt-8">
        <nav aria-label="Demo screens" className="mb-7 grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1.5 shadow-sm">
          <ScreenButton active={screen === "officer"} onClick={() => setScreen("officer")}>
            <BookOpen aria-hidden="true" /> Officer
          </ScreenButton>
          <ScreenButton active={screen === "student"} onClick={() => setScreen("student")}>
            <GraduationCap aria-hidden="true" /> Student
          </ScreenButton>
          <ScreenButton active={screen === "lecturer"} onClick={() => setScreen("lecturer")}>
            <UserRound aria-hidden="true" /> Lecturer
          </ScreenButton>
        </nav>

        {screen === "officer" && (
          <div className="screen-enter">
            <ScreenHeading
              eyebrow="SCHEDULE DESK"
              title="Timetable Officer"
              detail={`${publishedCount} published · ${unpublishedCount} draft`}
            />
            <section
              aria-labelledby="officer-grid-title"
              className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground">WEEK AT A GLANCE</p>
                  <h3 id="officer-grid-title" className="mt-1 font-display text-xl">
                    Every class this week
                  </h3>
                </div>
                <GridLegend />
              </div>
              <WeekGrid entries={timetable} emptyMessage="No classes in this timetable yet." />
            </section>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.95fr)] lg:gap-8">
              <section aria-labelledby="existing-title" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-widest text-muted-foreground">LIVE REGISTER</p>
                    <h3 id="existing-title" className="mt-1 font-display text-xl">Existing classes</h3>
                  </div>
                  <span className="rounded-sm bg-surface-tint px-2 py-1 text-xs font-medium text-secondary-foreground">
                    {timetable.length} {timetable.length === 1 ? "class" : "classes"}
                  </span>
                </div>
                {timetable.length === 0 ? (
                  <p className="border-t border-border py-5 text-sm text-muted-foreground">No classes in this timetable yet.</p>
                ) : (
                  <div className="divide-y divide-border border-t border-border">
                    {timetable.map((entry) => (
                      <article key={entry.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold">{entry.course}</h4>
                            <span className={entry.published ? "status-published rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" : "status-draft rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"}>
                              {entry.published ? "Published" : "Draft"}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{entry.level} · {entry.lecturer}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground sm:justify-end">
                          <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-3.5 text-primary" />{entry.day}</span>
                          <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" className="size-3.5 text-primary" />{formatTime(entry.startTime)}–{formatTime(entry.endTime)}</span>
                          <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-3.5 text-primary" />{entry.venue}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="add-class-title" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground">NEW BOOKING</p>
                  <h3 id="add-class-title" className="mt-1 font-display text-xl">Add a class</h3>
                </div>
                <form onSubmit={handleCheckAndSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <Label htmlFor="course" className="text-xs text-muted-foreground">Course</Label>
                      <Input id="course" value={draft.course} onChange={(event) => updateDraft("course", event.target.value)} required className="mt-1.5 bg-background" />
                    </div>
                    <DemoSelect id="level" label="Level" value={draft.level} onChange={(value) => updateDraft("level", value as Level)} options={LEVELS} />
                    <DemoSelect id="lecturer" label="Lecturer" value={draft.lecturer} onChange={(value) => updateDraft("lecturer", value)} options={DEMO_LECTURERS} />
                    <DemoSelect id="day" label="Day" value={draft.day} onChange={(value) => updateDraft("day", value as TimetableDraft["day"])} options={DAYS} />
                    <DemoSelect id="venue" label="Venue" value={draft.venue} onChange={(value) => updateDraft("venue", value)} options={["1K Hall", "Lecture Room B", "Lecture Room C"]} />
                    <div>
                      <Label htmlFor="start-time" className="text-xs text-muted-foreground">Start time</Label>
                      <Input id="start-time" type="time" value={draft.startTime} onChange={(event) => updateDraft("startTime", event.target.value)} required className="mt-1.5 bg-background" />
                    </div>
                    <div>
                      <Label htmlFor="end-time" className="text-xs text-muted-foreground">End time</Label>
                      <Input id="end-time" type="time" value={draft.endTime} onChange={(event) => updateDraft("endTime", event.target.value)} required className="mt-1.5 bg-background" />
                    </div>
                  </div>

                  {timeError && (
                    <div role="alert" className="flex items-start gap-2 border-l-4 border-destructive bg-danger-soft px-3 py-2.5 text-sm text-destructive">
                      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <p>{timeError}</p>
                    </div>
                  )}

                  {conflicts.length > 0 && (
                    <div role="alert" className="conflict-surface border-l-4 border-destructive px-3 py-3.5">
                      <div className="flex items-start gap-2">
                        <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
                        <div>
                          <p className="font-semibold text-destructive">Booking conflict found</p>
                          {conflicts.map(({ entry, reasons }) => (
                            <div key={entry.id} className="mt-2 text-sm">
                              <p className="font-medium text-foreground">{entry.course} · {entry.day}, {formatTime(entry.startTime)}–{formatTime(entry.endTime)}</p>
                              <p className="mt-0.5 text-muted-foreground">{entry.venue} · {entry.lecturer} · {entry.level}</p>
                              <p className="mt-1 text-xs text-destructive">Overlapping {reasons.map((reason) => reason === "venue" ? "venue" : reason).join(", ")} booking</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      {suggestions.length > 0 && (
                        <div className="ml-6 mt-3 border-t border-destructive/20 pt-3">
                          <p className="mb-2 text-xs font-semibold text-foreground">Available suggestion</p>
                          <div className="flex flex-wrap gap-2">
                            {suggestions.map((suggestion) => (
                              <Button key={`${suggestion.kind}-${suggestion.label}`} type="button" variant="outline" size="sm" onClick={() => applySuggestion(suggestion)} className="bg-card">
                                {suggestion.kind === "venue" ? <MapPin aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
                                {suggestion.kind === "venue" ? `Use ${suggestion.label}` : suggestion.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {notice && (
                    <p role="status" className="flex items-center gap-2 text-sm text-success">
                      <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />{notice}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
                    <Button type="submit" disabled={savedDraftSignature === draftSignature} className="sm:flex-1">
                      <CheckCircle2 aria-hidden="true" /> Check &amp; save draft
                    </Button>
                    {unpublishedCount > 0 && (
                      <Button type="button" variant="outline" onClick={publishTimetable} className="sm:flex-1">
                        <BookOpen aria-hidden="true" /> Publish timetable
                      </Button>
                    )}
                  </div>
                </form>
              </section>
            </div>
          </div>
        )}

        {screen === "student" && (
          <div className="screen-enter">
            <ScreenHeading eyebrow="STUDENT VIEW" title="Student Dashboard" detail="Published timetable" />
            <section aria-labelledby="student-classes-title" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground">YOUR CLASSES</p>
                  <h3 id="student-classes-title" className="mt-1 font-display text-xl">{studentLevel || "Select a schedule"}</h3>
                </div>
                <DemoSelect id="student-level" label="Choose your level" value={studentLevel} onChange={(value) => setStudentLevel(value as Level)} options={LEVELS} />
              </div>
              {studentLevel ? <>
              {lecturer ? <>
              <PublishedClassList
                entries={timetable.filter((entry) => entry.published && entry.level === studentLevel)}
                emptyMessage={`No published classes for ${studentLevel.toLowerCase()} yet.`}
              />
              <p className="mt-6 text-xs font-semibold tracking-widest text-muted-foreground">WEEK AT A GLANCE</p>
              <WeekGrid
                entries={timetable.filter((entry) => entry.published && entry.level === studentLevel)}
                emptyMessage={`No published classes for ${studentLevel.toLowerCase()} yet.`}
              />
            </> : <p className="mt-5 rounded-xl bg-muted p-4 text-sm text-muted-foreground">Choose a level to see its published classes.</p>}
            </> : <p className="mt-5 rounded-xl bg-muted p-4 text-sm text-muted-foreground">Choose a lecturer to see their published classes.</p>}
            </section>
          </div>
        )}

        {screen === "lecturer" && (
          <div className="screen-enter">
            <ScreenHeading eyebrow="LECTURER VIEW" title="Lecturer Dashboard" detail="Published timetable" />
            <section aria-labelledby="lecturer-classes-title" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground">YOUR TEACHING SCHEDULE</p>
                  <h3 id="lecturer-classes-title" className="mt-1 font-display text-xl">{lecturer || "Select a schedule"}</h3>
                </div>
                <DemoSelect id="lecturer-picker" label="Choose a lecturer" value={lecturer} onChange={setLecturer} options={DEMO_LECTURERS} />
              </div>
              <PublishedClassList
                entries={timetable.filter((entry) => entry.published && entry.lecturer === lecturer)}
                emptyMessage="No published classes for this lecturer yet."
              />
              <p className="mt-6 text-xs font-semibold tracking-widest text-muted-foreground">WEEK AT A GLANCE</p>
              <WeekGrid
                entries={timetable.filter((entry) => entry.published && entry.lecturer === lecturer)}
                emptyMessage="No published classes for this lecturer yet."
              />
            </section>
          </div>
        )}

        <footer className="mt-8 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Fictional timetable data · Saved in this browser only
        </footer>
      </main>
    </div>
  );
}

function ScreenButton({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant={active ? "default" : "ghost"}
      aria-pressed={active}
      onClick={onClick}
      className="h-10 w-full gap-1.5 px-1.5 text-[11px] sm:gap-2 sm:px-3 sm:text-sm"
    >
      {children}
    </Button>
  );
}

function ScreenHeading({ eyebrow, title, detail }: { eyebrow: string; title: string; detail: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold tracking-widest text-primary">{eyebrow}</p>
        <h2 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{title}</h2>
      </div>
      <p className="mb-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <CheckCircle2 aria-hidden="true" className="size-3.5 text-success" />{detail}
      </p>
    </div>
  );
}

function GridLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm border border-primary/50 bg-primary/10" />
        Published
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm border border-warning/60 bg-warning/25" />
        Draft
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm border border-destructive bg-destructive/10" />
        Clash
      </span>
    </div>
  );
}

function DemoSelect<Value extends string>({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: Value | "";
  onChange: (value: string) => void;
  options: readonly Value[];
}) {
  return (
    <div className="min-w-0 flex-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="mt-1.5 bg-background">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function PublishedClassList({ entries, emptyMessage }: { entries: TimetableEntry[]; emptyMessage: string }) {
  if (entries.length === 0) {
    return (
      <div className="mt-5 border-y border-border py-8 text-center">
        <CalendarDays aria-hidden="true" className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="mt-5 divide-y divide-border border-y border-border">
      {entries.map((entry) => (
        <article key={entry.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] sm:items-center">
          <div>
            <p className="font-semibold">{entry.course}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{entry.level}</p>
          </div>
          <div className="grid grid-cols-1 gap-2 text-sm text-muted-foreground sm:grid-cols-3 sm:gap-3">
            <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-4 text-primary" />{entry.day}</span>
            <span className="inline-flex items-center gap-2"><Clock3 aria-hidden="true" className="size-4 text-primary" />{formatTime(entry.startTime)}–{formatTime(entry.endTime)}</span>
            <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" className="size-4 text-primary" />{entry.venue}</span>
          </div>
        </article>
      ))}
    </div>
  );
}