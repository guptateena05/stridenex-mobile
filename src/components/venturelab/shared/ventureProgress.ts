import type { MilestoneStatus, VentureMilestone, VentureTask } from '@/api/execution.services';
import type { AssignableMember } from '@/api/team.services';

/** Backend roadmap (milestones + tasks) summary matching Web commit c16f525. */
export interface RoadmapSummary {
  milestonesDone: number;
  milestonesTotal: number;
  tasksDone: number;
  tasksTotal: number;
  /** First milestone that isn't Completed, in sequence order. */
  next: { title: string; targetDate: string | null } | null;
}

const STAGE_ORDER = ['Discovery', 'Story', 'Canvas', 'Execution', 'Launched'] as const;

export function stageReached(currentStage: string | undefined | null, targetStage: string): boolean {
  const at = STAGE_ORDER.indexOf((currentStage || '') as (typeof STAGE_ORDER)[number]);
  return at >= 0 && at >= STAGE_ORDER.indexOf(targetStage as (typeof STAGE_ORDER)[number]);
}

export function summarizeRoadmap(
  milestones: { title: string; status: string; sequence: number; target_date: string | null }[],
  tasks: { status: string }[]
): RoadmapSummary {
  const next = [...milestones]
    .sort((a, b) => a.sequence - b.sequence)
    .find((m) => m.status !== 'Completed');
  return {
    milestonesDone: milestones.filter((m) => m.status === 'Completed').length,
    milestonesTotal: milestones.length,
    tasksDone: tasks.filter((t) => t.status === 'Done').length,
    tasksTotal: tasks.length,
    next: next ? { title: next.title, targetDate: next.target_date } : null,
  };
}

export function executionCompletion(roadmap?: RoadmapSummary | null): number {
  return roadmap && roadmap.tasksTotal > 0
    ? Math.round((roadmap.tasksDone / roadmap.tasksTotal) * 100)
    : 0;
}

/**
 * Weighted progress matching Web c16f525 (discovery 10%, canvas 40%, roadmap 40%, team 10%).
 * Used as fallback when backend `overall_progress` is missing, or to keep live progress aligned.
 */
export function weightedVentureProgress(params: {
  stage?: string | null;
  roadmap?: RoadmapSummary | null;
  collaboratorsCount?: number;
  canvasPct?: number;
}): number {
  const discovery = stageReached(params.stage, 'Story') ? 100 : 0;
  const canvas = stageReached(params.stage, 'Execution')
    ? 100
    : params.canvasPct !== undefined
      ? params.canvasPct
      : stageReached(params.stage, 'Canvas')
        ? 100
        : 0;
  const roadmap = stageReached(params.stage, 'Launched')
    ? 100
    : executionCompletion(params.roadmap);
  const team = (params.collaboratorsCount ?? 0) >= 1 ? 100 : 0;
  return Math.round(discovery * 0.1 + canvas * 0.4 + roadmap * 0.4 + team * 0.1);
}

/**
 * Sequential Startup Journey steps matching Web c16f525 utils.ts `journeySteps()`.
 */
export function computeJourneySteps(params: {
  stage?: string | null;
  roadmap?: RoadmapSummary | null;
  collaboratorsCount?: number;
}) {
  const discoveryComplete = stageReached(params.stage, 'Story');
  const canvasComplete = stageReached(params.stage, 'Execution') || stageReached(params.stage, 'Launched');
  const executionComplete =
    stageReached(params.stage, 'Launched') ||
    (!!params.roadmap && params.roadmap.tasksTotal > 0 && params.roadmap.tasksDone >= params.roadmap.tasksTotal);
  const teamComplete = (params.collaboratorsCount ?? 0) >= 1;

  const done = [discoveryComplete, canvasComplete, executionComplete, teamComplete];
  const base = [
    {
      key: 'discover',
      title: '1. Discover Your Idea',
      desc: 'Capture the problem, audience and solution.',
      screen: 'Discovery',
    },
    {
      key: 'model',
      title: '2. Define Business Model',
      desc: 'Fill all 9 blocks of the canvas.',
      screen: 'Canvas',
    },
    {
      key: 'execution',
      title: '3. Execution Roadmap',
      desc: 'Work through milestones and tasks.',
      screen: 'Execution',
    },
    {
      key: 'team',
      title: '4. Team & Collaboration',
      desc: 'Bring co-founders and mentors on board.',
      screen: 'Team',
    },
  ];

  let nextAssigned = false;
  return {
    completedCount: done.filter(Boolean).length,
    steps: base.map((item, idx) => {
      let status: 'Done' | 'In Progress' | 'Upcoming' = 'Upcoming';
      if (done[idx]) {
        status = 'Done';
      } else if (!nextAssigned) {
        status = 'In Progress';
        nextAssigned = true;
      }
      return { ...item, status };
    }),
  };
}

/**
 * Optimistic mirror of the backend milestone progress rule (from Web c16f525 `useExecution.ts`).
 */
export function recomputeMilestone(
  milestoneName: string | null | undefined,
  tasksList: VentureTask[],
  milestonesList: VentureMilestone[]
): VentureMilestone[] {
  if (!milestoneName) return milestonesList;
  return milestonesList.map((m) => {
    if (m.name !== milestoneName) return m;
    const msTasks = tasksList.filter((t) => t.milestone === milestoneName);
    if (!msTasks.length) return m;
    const doneCount = msTasks.filter((t) => t.status === 'Done').length;
    const pct = Math.round((doneCount / msTasks.length) * 100);
    const status: MilestoneStatus =
      pct === 100
        ? 'Completed'
        : doneCount > 0 && m.status === 'Pending'
          ? 'In Progress'
          : m.status === 'Completed'
            ? 'In Progress'
            : m.status;
    return pct === m.completion_percent && status === m.status
      ? m
      : { ...m, completion_percent: pct, status };
  });
}

/** Format ISO date ("2026-12-04") as "4 Dec" matching Web VentureCard. */
export function formatShortDayMonth(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Assignee picker option matching Web `assignee.tsx`. */
export interface AssigneeOption {
  student: string;
  label: string;
  /** False if still assigned on a task but can no longer be picked (e.g. downgraded to Viewer). */
  assignable: boolean;
}

export function buildAssigneeOptions(
  assignable: AssignableMember[],
  tasks: VentureTask[] = []
): AssigneeOption[] {
  const out: AssigneeOption[] = assignable.map((m) => ({
    student: m.student,
    label: m.role_title ? `${m.student_name} (${m.role_title})` : m.student_name,
    assignable: true,
  }));
  for (const t of tasks) {
    if (t.assigned_to && !out.some((o) => o.student === t.assigned_to)) {
      out.push({
        student: t.assigned_to,
        label: t.assigned_to_name || t.assigned_to,
        assignable: false,
      });
    }
  }
  return out;
}

/** Format "You + N collaborator(s)" / "You own this venture" / "You can edit" / "You can view". */
export function formatOwnershipFooter(params: {
  myPermission?: string | null;
  collaboratorsCount?: number;
}): string {
  const perm = params.myPermission || 'Owner';
  if (perm === 'Owner') {
    const c = params.collaboratorsCount ?? 0;
    if (c > 0) {
      return `You + ${c} collaborator${c === 1 ? '' : 's'}`;
    }
    return 'You own this venture';
  }
  return perm === 'Editor' ? 'You can edit' : 'You can view';
}
