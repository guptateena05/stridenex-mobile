import {
  CheckCircle2,
  Circle,
  OctagonAlert,
  PlayCircle,
} from 'lucide-react-native';
import type {
  MilestoneStatus,
  TaskBlocker,
  TaskPriority,
  TaskStatus,
  VentureMilestone,
  VentureTask,
} from '@/api/execution.services';

export const errMsg = (e: unknown): string =>
  e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';

/* ---------------- Date helpers (pure JS, no external dep) ---------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toIsoYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDay(iso?: string | null): Date | null {
  if (!iso) return null;
  const clean = iso.slice(0, 10);
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

export function fmtDay(iso?: string | null): string {
  const d = parseDay(iso);
  if (!d) return 'No date';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** True when both dates are set and the end is before the start (dates are "YYYY-MM-DD"). */
export const isBadRange = (start?: string | null, end?: string | null): boolean =>
  !!start && !!end && end.slice(0, 10) < start.slice(0, 10);

export const RANGE_ERROR = 'End date cannot be earlier than start date';

/** "10 Dec – 20 Dec", "Starts 10 Dec", "Ends 20 Dec"; the year is shown when it isn't this year. Null when neither is set. */
export function rangeLabel(
  start?: string | null,
  end?: string | null,
  now = new Date()
): string | null {
  const s = parseDay(start);
  const e = parseDay(end);
  const fmt = (d: Date) =>
    d.getFullYear() === now.getFullYear()
      ? `${d.getDate()} ${MONTHS[d.getMonth()]}`
      : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (s && e) return `${fmt(s)} – ${fmt(e)}`;
  if (s) return `Starts ${fmt(s)}`;
  if (e) return `Ends ${fmt(e)}`;
  return null;
}

export function dueInfo(
  iso: string | null | undefined,
  done: boolean,
  now = new Date()
): { label: string; color: string; overdue: boolean } {
  const d = parseDay(iso);
  if (!d) return { label: 'No target date', color: '#94A3B8', overdue: false };
  const label = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (done) return { label, color: '#64748B', overdue: false };

  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetTime = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((targetTime - startToday) / (1000 * 60 * 60 * 24));

  if (days < 0) return { label: `${label} · ${-days}d overdue`, color: '#DC2626', overdue: true };
  if (days === 0) return { label: `${label} · due today`, color: '#EA580C', overdue: false };
  if (days <= 7) return { label: `${label} · in ${days}d`, color: '#EA580C', overdue: false };
  return { label, color: '#64748B', overdue: false };
}

/* ---------------- Milestone meta ---------------- */

export const MILESTONE_STATUS_META: Record<
  MilestoneStatus,
  {
    icon: any;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    barColor: string;
    dotBg: string;
    dotText: string;
  }
> = {
  Pending: {
    icon: Circle,
    badgeBg: '#F1F5F9',
    badgeText: '#334155',
    badgeBorder: '#E2E8F0',
    barColor: '#94A3B8',
    dotBg: '#E2E8F0',
    dotText: '#334155',
  },
  'In Progress': {
    icon: PlayCircle,
    badgeBg: '#EFF6FF',
    badgeText: '#0F0FBD',
    badgeBorder: '#BFDBFE',
    barColor: '#0F0FBD',
    dotBg: '#0F0FBD',
    dotText: '#FFFFFF',
  },
  Completed: {
    icon: CheckCircle2,
    badgeBg: '#ECFDF5',
    badgeText: '#065F46',
    badgeBorder: '#A7F3D0',
    barColor: '#10B981',
    dotBg: '#10B981',
    dotText: '#FFFFFF',
  },
  Blocked: {
    icon: OctagonAlert,
    badgeBg: '#FEF2F2',
    badgeText: '#B91C1C',
    badgeBorder: '#FECACA',
    barColor: '#EF4444',
    dotBg: '#EF4444',
    dotText: '#FFFFFF',
  },
};

export function percentForMilestoneStatus(status: MilestoneStatus, current: number): number | undefined {
  if (status === 'Completed') return 100;
  if (status === 'Pending') return 0;
  return current >= 100 ? 50 : undefined;
}

/* ---------------- Task meta ---------------- */

export const PRIORITY_TONE: Record<TaskPriority, { bg: string; text: string; border: string }> = {
  Low: { bg: '#F1F5F9', text: '#334155', border: '#E2E8F0' },
  Medium: { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' },
  High: { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' },
  Urgent: { bg: '#FEF2F2', text: '#B91C1C', border: '#FECACA' },
};

export const STATUS_TONE: Record<TaskStatus, { dot: string; head: string }> = {
  Backlog: { dot: '#94A3B8', head: '#334155' },
  'To Do': { dot: '#3B82F6', head: '#1E40AF' },
  'In Progress': { dot: '#0F0FBD', head: '#0F0FBD' },
  'In Review': { dot: '#F59E0B', head: '#92400E' },
  Done: { dot: '#10B981', head: '#065F46' },
};

export const getStageBadgeTone = (stage?: string) => {
  switch (stage) {
    case 'Story':
    case 'Validation':
      return { bg: '#FEF3C7', text: '#B45309' };
    case 'Ideation':
      return { bg: '#F3E8FF', text: '#6B21A8' };
    case 'Development':
    case 'Canvas':
      return { bg: '#DBEAFE', text: '#1E40AF' };
    case 'Launch':
    case 'Launch Ready':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'Discovery':
    default:
      return { bg: '#F5F3FF', text: '#7C3AED' };
  }
};

/** What stands between a task and Done. */
export interface TaskGate {
  /** Prerequisites that aren't Done yet. */
  blockers: TaskBlocker[];
  /** Subtasks still open. */
  openSubtasks: number;
}

/**
 * Worked out from the tasks we hold, so badges follow prerequisites the moment they move;
 * the backend's own `blocked_by` / `incomplete_checklist_count` fill in what we can't see.
 */
export function taskGate(
  t: VentureTask,
  byName: Map<string, VentureTask>,
  milestones: VentureMilestone[]
): TaskGate {
  const msTitle = (name?: string | null) => milestones.find((m) => m.name === name)?.title;
  const fromDeps: TaskBlocker[] = t.dependencies.map((d) => {
    const live = byName.get(d.depends_on_task);
    return {
      name: d.depends_on_task,
      title: live?.title ?? d.depends_on_title ?? d.depends_on_task,
      status: live?.status ?? d.depends_on_status ?? '',
      milestone: live?.milestone ?? d.depends_on_milestone ?? '',
      milestone_title:
        msTitle(live?.milestone ?? d.depends_on_milestone) ?? d.depends_on_milestone_title,
    };
  });
  const source = t.dependencies.length
    ? fromDeps
    : (t.blocked_by ?? []).map((b) => ({
        ...b,
        status: byName.get(b.name)?.status ?? b.status,
      }));
  const blockers = source.filter((b) => b.status !== 'Done');
  const openSubtasks = t.checklist.length
    ? t.checklist.filter((c) => !c.is_completed).length
    : t.incomplete_checklist_count ?? 0;
  return { blockers, openSubtasks };
}
