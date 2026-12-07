import { api } from "./api.services";

/*
 * Execution Hub — solution types (archetypes), the auto-selected roadmap,
 * venture milestones and tasks.
 * Exact 1:1 parity with Web (stridenex/src/services/execution.services.ts):
 *  - Errors may come back as HTTP 200 with message.status = "error"; the useful reason
 *    is inside `_server_messages`, so unwrap() reads it from there.
 *  - update_milestone / delete_milestone only accept POST (PUT returns 403).
 *  - create_milestone requires `sequence` (avoids backend max(sequence) SQL error).
 *  - Marking a milestone Completed does not change completion_percent on its own.
 *  - update_task / update_checklist_item only accept PUT; delete_task / delete_checklist_item
 *    only DELETE (POST returns 403).
 *  - update_task ignores null: send "" to clear due_date / start_date / end_date / description / assigned_to.
 *  - start_date / end_date are optional; end before start is rejected
 *    ("End date cannot be earlier than start date").
 *  - update_task ignores `milestone` (a task can't be moved to another milestone).
 *  - delete_task refuses template tasks (is_custom = 0).
 *  - apply_roadmap_template takes only { venture }: every venture gets the standard
 *    6-business-lever template (6 milestones linked to BMC blocks, starter tasks).
 *  - Completion guards (all rejected with a readable message):
 *      a task can't be Done while a subtask or a prerequisite task isn't;
 *      a milestone can't be Completed while any of its tasks isn't Done.
 *    Reopening a Done task reverts its Done dependents (update_task returns
 *    `reverted_dependents`); adding / unticking a subtask on a Done task reverts it.
 */

const ARCHETYPE = "method/stridenex_app.entrepreneurship.doctype.venture_archetype.venture_archetype";
const TEMPLATE = "method/stridenex_app.entrepreneurship.doctype.venture_roadmap_template.venture_roadmap_template";
const MILESTONE = "method/stridenex_app.entrepreneurship.doctype.venture_milestone.venture_milestone";
const TASK = "method/stridenex_app.entrepreneurship.doctype.venture_task.venture_task";

/** A solution type. The backend picks the roadmap template from it plus the venture's industry sector. */
export interface VentureArchetype {
  /** e.g. "Hardware_MedTech" — send this as `archetype`. */
  name: string;
  archetype_code: string;
  /** e.g. "Medical Device & Clinical Hardware". */
  title: string;
  description: string | null;
  sort_order: number;
}

export const MILESTONE_STATUSES = ["Pending", "In Progress", "Completed", "Blocked"] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export interface VentureMilestone {
  name: string;
  venture: string;
  sequence: number;
  title: string;
  target_date: string | null;
  status: MilestoneStatus;
  completion_percent: number;
  is_custom: number;
  creation?: string;
  /** BMC block names (backend spelling, e.g. "Key Partnerships") this milestone moves forward. */
  linked_bmc_blocks?: string[];
  total_tasks?: number;
  done_tasks?: number;
}

export const DEPENDENCY_TYPES = ["Finish to Start", "Start to Start"] as const;
export type DependencyType = (typeof DEPENDENCY_TYPES)[number];

/** A prerequisite of a task (may sit in another milestone). */
export interface TaskDependency {
  name?: string;
  depends_on_task: string;
  dependency_type?: DependencyType;
  depends_on_title?: string;
  depends_on_status?: string;
  depends_on_milestone?: string;
  depends_on_milestone_title?: string;
}

export interface TaskBlocker {
  name: string;
  title: string;
  status: string;
  milestone: string;
  milestone_title?: string;
}

export interface VentureTaskChecklist {
  /** Row id — send it as `checklist_id`. */
  name: string;
  checklist_item: string;
  is_completed: number;
}

/** What "Start Execution Process" (apply_roadmap_template) returns. */
export interface ApplyRoadmapResponse {
  venture: string;
  /** The template the backend auto-selected. */
  template: string;
  /** The archetype now saved on the venture. */
  archetype: string | null;
  total_milestones: number;
  total_tasks: number;
  milestones: VentureMilestone[];
}

export const TASK_STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface VentureTask {
  name: string;
  venture: string;
  milestone: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Student id of the assignee (Owner or an accepted Editor), or null. */
  assigned_to: string | null;
  /** Display name of the assignee, or null. */
  assigned_to_name?: string | null;
  due_date: string | null;
  /** Optional planned window ("YYYY-MM-DD"); end can't be before start. */
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  order_in_column: number;
  /** When the task was created (used to place undated tasks on the Gantt chart). */
  creation?: string;
  /** 1 = created by the student (deletable); 0 = generated from a roadmap template. */
  is_custom: number;
  checklist: VentureTaskChecklist[];
  /** Prerequisite tasks that must be Done before this one can be. */
  dependencies: TaskDependency[];
  /** Prerequisites that aren't Done yet (backend view at load time). */
  blocked_by?: TaskBlocker[];
  is_blocked?: boolean;
  incomplete_checklist_count?: number;
}

/** Dependency rows as create_task / update_task take them (the list replaces the old one). */
export type DependencyInput = { depends_on_task: string; dependency_type?: DependencyType };

export interface NewTaskPayload {
  venture: string;
  milestone: string;
  title: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigned_to?: string | null;
  due_date?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  description?: string | null;
  order_in_column?: number;
  checklist?: { checklist_item: string; is_completed?: number }[];
  dependencies?: DependencyInput[];
}

export type TaskPatch = Partial<
  Pick<VentureTask, "title" | "status" | "priority" | "assigned_to" | "due_date" | "start_date" | "end_date" | "description" | "order_in_column">
> & {
  dependencies?: DependencyInput[];
};

/**
 * What update_task answers: the saved task (only keys carried in the response) plus
 * dependents the backend moved back to In Progress because this task was reopened.
 */
export type TaskUpdateResult = Partial<VentureTask> & { name: string; reverted_dependents: string[] };

type FrappeMsg<T = unknown> = {
  status?: string;
  message?: string;
  data?: T;
} & Record<string, unknown>;

type Envelope<T> = {
  message?: FrappeMsg<T>;
  _server_messages?: string;
};

/** Pull the human message out of Frappe's `_server_messages` (a JSON list of JSON strings). */
function serverMessage(raw?: string): string | null {
  if (!raw) return null;
  try {
    const list = JSON.parse(raw) as string[];
    for (const item of list) {
      const msg = (JSON.parse(item) as { message?: string }).message;
      if (msg) return msg.replace(/<[^>]+>/g, "").trim();
    }
  } catch {
    /* not the usual shape */
  }
  return null;
}

function unwrapMessage<T>(resData: unknown): FrappeMsg<T> {
  const env = resData as Envelope<T> | null;
  const m = env?.message;
  if (!m || (m.status && m.status !== "success")) {
    throw new Error(serverMessage(env?._server_messages) || m?.message || "Something went wrong. Please try again.");
  }
  return m;
}

/** Handles both Axios responses and Axios error bodies cleanly. */
async function request<T>(p: Promise<{ data: unknown }>): Promise<T> {
  try {
    const res = await p;
    return unwrapMessage<T>(res.data).data as T;
  } catch (e: any) {
    const body = e?.response?.data as Envelope<T> | undefined;
    if (body) {
      throw new Error(serverMessage(body._server_messages) || body.message?.message || e?.message || "Request failed");
    }
    throw e;
  }
}

/** Same as request(), returning the whole message envelope (to read top-level fields like reverted_dependents). */
async function requestMessage<T>(p: Promise<{ data: unknown }>): Promise<FrappeMsg<T>> {
  try {
    const res = await p;
    return unwrapMessage<T>(res.data);
  } catch (e: any) {
    const body = e?.response?.data as Envelope<T> | undefined;
    if (body) {
      throw new Error(serverMessage(body._server_messages) || body.message?.message || e?.message || "Request failed");
    }
    throw e;
  }
}

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || d);
const optNum = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : num(v));

/** Block links may arrive as names or as child rows ({ bmc_block } / { block_name }). */
function toBlockNames(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) {
    return typeof v === "string" && v.trim()
      ? v.split(",").map((x) => x.trim()).filter(Boolean)
      : undefined;
  }
  return v
    .map((x) =>
      typeof x === "string"
        ? x
        : ((x as Record<string, unknown>)?.bmc_block ??
            (x as Record<string, unknown>)?.block_name ??
            (x as Record<string, unknown>)?.block) as string
    )
    .filter((x): x is string => typeof x === "string" && !!x.trim());
}

const toMilestone = (m: Partial<VentureMilestone>): VentureMilestone => ({
  name: m.name ?? "",
  venture: m.venture ?? "",
  sequence: num(m.sequence),
  title: m.title ?? "Untitled milestone",
  target_date: m.target_date ?? null,
  status: (MILESTONE_STATUSES as readonly string[]).includes(m.status as string)
    ? (m.status as MilestoneStatus)
    : "Pending",
  completion_percent: Math.max(0, Math.min(100, num(m.completion_percent))),
  is_custom: num(m.is_custom),
  creation: m.creation,
  linked_bmc_blocks: toBlockNames(m.linked_bmc_blocks),
  total_tasks: optNum(m.total_tasks),
  done_tasks: optNum(m.done_tasks),
});

const toDependencies = (rows: unknown): TaskDependency[] =>
  (Array.isArray(rows) ? rows : [])
    .map((r: Partial<TaskDependency> & { task?: string }) => ({
      name: r.name,
      depends_on_task: r.depends_on_task ?? r.task ?? "",
      dependency_type: (DEPENDENCY_TYPES as readonly string[]).includes(r.dependency_type as string)
        ? r.dependency_type
        : undefined,
      depends_on_title: r.depends_on_title,
      depends_on_status: r.depends_on_status,
      depends_on_milestone: r.depends_on_milestone,
      depends_on_milestone_title: r.depends_on_milestone_title,
    }))
    .filter((d) => d.depends_on_task);

const toBlockers = (rows: unknown): TaskBlocker[] | undefined =>
  Array.isArray(rows)
    ? rows
        .map((r: Partial<TaskBlocker>) => ({
          name: r.name ?? "",
          title: r.title ?? r.name ?? "",
          status: r.status ?? "",
          milestone: r.milestone ?? "",
          milestone_title: r.milestone_title,
        }))
        .filter((b) => b.name)
    : undefined;

const toChecklist = (rows: unknown): VentureTaskChecklist[] =>
  (Array.isArray(rows) ? rows : []).map((r: Partial<VentureTaskChecklist>) => ({
    name: r.name ?? "",
    checklist_item: r.checklist_item ?? "",
    is_completed: r.is_completed ? 1 : 0,
  }));

const toTask = (t: Partial<VentureTask>): VentureTask => ({
  name: t.name ?? "",
  venture: t.venture ?? "",
  milestone: t.milestone ?? null,
  title: t.title ?? "Untitled task",
  status: (TASK_STATUSES as readonly string[]).includes(t.status as string) ? (t.status as TaskStatus) : "Backlog",
  priority: (TASK_PRIORITIES as readonly string[]).includes(t.priority as string)
    ? (t.priority as TaskPriority)
    : "Medium",
  assigned_to: t.assigned_to || null,
  assigned_to_name: t.assigned_to_name || null,
  due_date: t.due_date ?? null,
  start_date: t.start_date || null,
  end_date: t.end_date || null,
  creation: t.creation || undefined,
  description: t.description ?? null,
  order_in_column: num(t.order_in_column),
  is_custom: num(t.is_custom),
  checklist: toChecklist(t.checklist),
  dependencies: toDependencies(t.dependencies),
  blocked_by: toBlockers(t.blocked_by),
  is_blocked: t.is_blocked === undefined || t.is_blocked === null ? undefined : !!Number(t.is_blocked),
  incomplete_checklist_count: optNum(t.incomplete_checklist_count),
});

let archetypesCache: Promise<VentureArchetype[]> | null = null;

export const executionService = {
  /** 1. Active solution types, in display order (cached for the session). */
  getVentureArchetypes(): Promise<VentureArchetype[]> {
    archetypesCache ??= request<VentureArchetype[] | { archetypes?: VentureArchetype[] }>(
      api.get(`${ARCHETYPE}.get_venture_archetypes`)
    )
      .then((data) =>
        (Array.isArray(data) ? data : data?.archetypes ?? [])
          .filter((a) => a?.name)
          .map((a) => ({
            name: a.name,
            archetype_code: a.archetype_code || a.name,
            title: a.title || a.name.replace(/_/g, " "),
            description: a.description ?? null,
            sort_order: num(a.sort_order),
          }))
          .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))
      )
      .catch((e) => {
        archetypesCache = null; // allow retry on error
        throw e;
      });
    return archetypesCache;
  },

  /**
   * 2. Start Execution Process: the backend applies the standard 6-business-lever
   * template (6 milestones linked to BMC blocks + starter tasks). Only once per venture.
   */
  async applyRoadmapTemplate(ventureId: string): Promise<ApplyRoadmapResponse> {
    const data = await request<Partial<ApplyRoadmapResponse> | null>(
      api.post(`${TEMPLATE}.apply_roadmap_template`, { venture: ventureId })
    );
    const milestones = (Array.isArray(data?.milestones) ? data.milestones : []).map(toMilestone);
    return {
      venture: data?.venture ?? ventureId,
      template: data?.template ?? "",
      archetype: data?.archetype ?? null,
      total_milestones: num(data?.total_milestones, milestones.length),
      total_tasks: num(data?.total_tasks),
      milestones,
    };
  },

  /** 3. Milestones of a venture, in sequence order. */
  async getMilestones(ventureId: string): Promise<VentureMilestone[]> {
    const data = await request<VentureMilestone[] | { milestones?: VentureMilestone[] }>(
      api.get(`${MILESTONE}.get_venture_milestones`, { params: { venture: ventureId } })
    );
    const list = Array.isArray(data) ? data : (data?.milestones ?? []);
    return list.map(toMilestone).sort((a, b) => a.sequence - b.sequence);
  },

  /** 4. Create a custom milestone. `sequence` must be sent. */
  async createMilestone(payload: {
    venture: string;
    title: string;
    target_date: string;
    sequence: number;
    linked_bmc_blocks?: string[];
  }): Promise<VentureMilestone> {
    return toMilestone(await request<VentureMilestone>(api.post(`${MILESTONE}.create_milestone`, payload)));
  },

  /** 5. Update a milestone (POST). */
  async updateMilestone(payload: {
    name: string;
    title?: string;
    target_date?: string;
    sequence?: number;
    status?: MilestoneStatus;
    completion_percent?: number;
    linked_bmc_blocks?: string[];
  }): Promise<VentureMilestone | null> {
    const data = await request<VentureMilestone | null>(api.post(`${MILESTONE}.update_milestone`, payload));
    return data && data.name ? toMilestone(data) : null;
  },

  /** 6. Delete a milestone (POST). */
  async deleteMilestone(name: string) {
    return request<unknown>(api.post(`${MILESTONE}.delete_milestone`, { name }));
  },

  /** 7. Tasks of a venture, optionally filtered. */
  async getTasks(params: {
    venture: string;
    milestone?: string;
    status?: string;
    priority?: string;
  }): Promise<{ tasks: VentureTask[]; total: number }> {
    const data = await request<{ tasks?: VentureTask[]; total?: number } | VentureTask[]>(
      api.get(`${TASK}.get_venture_tasks`, { params: { ...params, page_length: 100 } })
    );
    const tasks = (Array.isArray(data) ? data : (data?.tasks ?? [])).map(toTask);
    return { tasks, total: Array.isArray(data) ? tasks.length : num(data?.total, tasks.length) };
  },

  /* ---------------- Task CRUD & checklists ---------------- */

  /** 8. Create a task (always custom). `milestone` is required by the backend. */
  async createTask(payload: NewTaskPayload): Promise<VentureTask> {
    const body = Object.fromEntries(
      Object.entries(payload).filter(([, v]) => v !== null && v !== undefined && v !== "")
    );
    return toTask(await request<VentureTask>(api.post(`${TASK}.create_task`, body)));
  },

  /**
   * 9. Update fields / move between columns / replace prerequisites (PUT). Cleared fields
   * are sent as "" (null is ignored). Rejected by completion guards or circular dependencies.
   */
  async updateTask(name: string, patch: TaskPatch): Promise<TaskUpdateResult> {
    const body: Record<string, unknown> = { name };
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) body[k] = v === null ? "" : v;
    }
    const msg = await requestMessage<(Partial<VentureTask> & { reverted_dependents?: unknown }) | null>(
      api.put(`${TASK}.update_task`, body)
    );
    const raw = msg.data ?? null;
    const reverted = raw?.reverted_dependents ?? msg.reverted_dependents;
    const reverted_dependents = Array.isArray(reverted)
      ? reverted.filter((x): x is string => typeof x === "string")
      : [];
    if (!raw || !raw.name) return { name, reverted_dependents };
    const full = toTask(raw);
    const out: Partial<VentureTask> = {};
    for (const k of Object.keys(full) as (keyof VentureTask)[]) {
      if (k in raw) (out as Record<string, unknown>)[k] = full[k];
    }
    return { ...out, name: full.name, reverted_dependents };
  },

  /** 10. Delete a custom task (DELETE ?name=). Template tasks are refused by the backend. */
  async deleteTask(name: string) {
    return request<unknown>(api.delete(`${TASK}.delete_task`, { params: { name } }));
  },

  /** 11. Add a checklist row; returns the task's full checklist (with the new row id). */
  async addChecklistItem(task: string, checklistItem: string): Promise<VentureTaskChecklist[]> {
    const data = await request<{ checklist?: VentureTaskChecklist[] }>(
      api.post(`${TASK}.add_checklist_item`, { task, checklist_item: checklistItem })
    );
    return toChecklist(data?.checklist);
  },

  /** 12. Toggle or rename a checklist row (PUT). `checklist_id` is the row's `name`. */
  async updateChecklistItem(payload: {
    task: string;
    checklist_id: string;
    checklist_item?: string;
    is_completed?: 0 | 1;
  }) {
    return request<unknown>(api.put(`${TASK}.update_checklist_item`, payload));
  },

  /** 13. Delete a checklist row (DELETE ?task=&checklist_id=). */
  async deleteChecklistItem(task: string, checklistId: string) {
    return request<unknown>(
      api.delete(`${TASK}.delete_checklist_item`, { params: { task, checklist_id: checklistId } })
    );
  },
};
