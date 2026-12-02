import {
  Boxes,
  CheckCircle2,
  Circle,
  Cpu,
  OctagonAlert,
  PlayCircle,
  Rocket,
  ShoppingBag,
} from 'lucide-react-native';
import type {
  MilestoneStatus,
  RoadmapTemplate,
  TaskPriority,
  TaskStatus,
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

/* ---------------- Template meta ---------------- */

const ARCHETYPE: Record<string, { label: string; icon: any; bg: string; text: string; border: string }> = {
  Tech_SaaS: { label: 'Tech & SaaS', icon: Cpu, bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE' },
  Hardware: { label: 'Hardware', icon: Boxes, bg: '#F1F5F9', text: '#334155', border: '#E2E8F0' },
  D2C: { label: 'D2C', icon: ShoppingBag, bg: '#FDF2F8', text: '#BE185D', border: '#FBCFE8' },
};

export const archetypeMeta = (a: string) =>
  ARCHETYPE[a] ?? {
    label: (a || 'Startup').replace(/_/g, ' '),
    icon: Rocket,
    bg: '#FFF7ED',
    text: '#C2410C',
    border: '#FED7AA',
  };

export const templateTaskCount = (t: RoadmapTemplate) =>
  t.milestones.reduce((n, m) => n + (m.tasks?.length ?? 0), 0);

export const formatWeeks = (days: number) => {
  const w = Math.round(days / 7);
  return w >= 2 ? `${w} weeks` : `${days} days`;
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
