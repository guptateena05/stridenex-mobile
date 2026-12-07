import { api } from "./api.services";

const BASE = "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas";

/** One sticky note on the canvas (a child row of the canvas doc). */
export interface CanvasNote {
  row_id: string;
  block_name: string; // e.g. "Value Propositions"
  item_text: string;
  is_assumption: number; // 1 = Assumption, 0 = Validated
  source_type?: string;
  order_index?: number;
  story_answer_ref?: string;
}

/** Notes grouped by backend block name. */
export type CanvasNoteBlocks = Record<string, CanvasNote[]>;

/** A milestone linked to a BMC block. */
export interface BMCBlockMilestoneSummary {
  name: string;
  sequence: number;
  title: string;
  status: string;
  completion_percent: number;
}

export const BLOCK_STATUSES = ['Unlinked', 'Pending', 'In Progress', 'Completed'] as const;
export type BlockStatus = (typeof BLOCK_STATUSES)[number];

/** How far the milestones linked to a block have got. Completed only when all of them are. */
export interface BMCBlockProgress {
  block_status: BlockStatus;
  total_linked: number;
  completed_linked: number;
  progress_percent: number;
  milestones: BMCBlockMilestoneSummary[];
}

export interface ActiveCanvasData {
  name: string;
  venture: string;
  version_number: number;
  version_label?: string;
  is_active: number;
  total_items_count: number;
  assumptions_count: number;
  blocks: CanvasNoteBlocks;
  /** Keyed by backend block name (e.g. "Key Partnerships"). */
  block_progress?: Record<string, BMCBlockProgress>;
}

export interface CanvasVersionSummary {
  name: string;
  venture: string;
  version_number: number;
  version_label: string; // e.g. "1.0", "1.1", "2"
  version_note?: string;
  is_active: number;
  total_items_count: number;
  assumptions_count: number;
  creation: string;
  modified: string;
}

/** A historical snapshot, normalised to the same block grouping as the active canvas. */
export interface CanvasVersionData extends Partial<CanvasVersionSummary> {
  name: string;
  blocks: CanvasNoteBlocks;
}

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

/** Every endpoint answers { message: { status, message, data } }. */
function unwrap<T>(res: any): T {
  const payload = res?.data ?? res;
  const m = payload?.message ?? payload;
  if (m && typeof m === "object" && "status" in m && m.status && m.status !== "success") {
    throw new Error(
      serverMessage(payload?._server_messages) || m?.message || "Something went wrong. Please try again."
    );
  }
  if (m && typeof m === "object" && "data" in m && m.data !== undefined) return m.data as T;
  if (m !== undefined) return m as T;
  return (payload?.data ?? payload) as T;
}

async function request<T>(p: Promise<any>): Promise<T> {
  try {
    return unwrap<T>(await p);
  } catch (e: any) {
    const body = e?.response?.data;
    if (body) {
      throw new Error(
        serverMessage(body._server_messages) || body.message?.message || e?.message || "Request failed"
      );
    }
    throw e;
  }
}

type RawNote = Partial<CanvasNote> & { name?: string; bmc_block?: string };

/** Normalise a note row (versions may name fields `name` / `bmc_block`). */
export const toNote = (r: RawNote): CanvasNote => ({
  ...r,
  row_id: r.row_id ?? r.name ?? "",
  block_name: r.block_name ?? r.bmc_block ?? "",
  item_text: r.item_text ?? "",
  is_assumption: r.is_assumption ? 1 : 0,
});

/** Accept either `blocks: {name: notes[]}` or a flat `canvas_items` list. */
export function toBlocks(data: { blocks?: Record<string, RawNote[]>; canvas_items?: RawNote[] } | null | undefined): CanvasNoteBlocks {
  const out: CanvasNoteBlocks = {};
  if (data?.blocks && typeof data.blocks === "object") {
    for (const [block, rows] of Object.entries(data.blocks)) {
      out[block] = (rows ?? []).map((r) => toNote({ block_name: block, ...r }));
    }
  } else {
    for (const r of data?.canvas_items ?? []) {
      const n = toNote(r);
      if (n.block_name) {
        (out[n.block_name] ??= []).push(n);
      }
    }
  }
  for (const rows of Object.values(out)) {
    rows.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  }
  return out;
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function toBlockProgress(raw: unknown): Record<string, BMCBlockProgress> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, BMCBlockProgress> = {};
  for (const [block, v] of Object.entries(raw as Record<string, Partial<BMCBlockProgress>>)) {
    if (!v || typeof v !== 'object') continue;
    const milestones = (Array.isArray(v.milestones) ? v.milestones : []).map(
      (m: Partial<BMCBlockMilestoneSummary>) => ({
        name: m.name ?? '',
        sequence: num(m.sequence),
        title: m.title ?? m.name ?? 'Milestone',
        status: m.status ?? 'Pending',
        completion_percent: Math.max(0, Math.min(100, num(m.completion_percent))),
      })
    );
    const total = v.total_linked !== undefined ? num(v.total_linked) : milestones.length;
    const done =
      v.completed_linked !== undefined
        ? num(v.completed_linked)
        : milestones.filter((m) => m.status === 'Completed').length;
    const status = (BLOCK_STATUSES as readonly string[]).includes(v.block_status as string)
      ? (v.block_status as BlockStatus)
      : total === 0
        ? 'Unlinked'
        : done === total
          ? 'Completed'
          : done > 0 || milestones.some((m) => m.status === 'In Progress')
            ? 'In Progress'
            : 'Pending';
    out[block] = {
      block_status: status,
      total_linked: total,
      completed_linked: done,
      progress_percent:
        v.progress_percent !== undefined
          ? Math.max(0, Math.min(100, num(v.progress_percent)))
          : total
            ? Math.round((done / total) * 100)
            : 0,
      milestones: milestones.sort((a, b) => a.sequence - b.sequence),
    };
  }
  return out;
}

export const canvasService = {
  /** 1. GET get_active_canvas — loads the venture's current canvas, notes, and block progress. */
  async getActiveCanvas(ventureId: string): Promise<ActiveCanvasData> {
    const data = await request<ActiveCanvasData & { canvas_items?: RawNote[] }>(
      api.get(`${BASE}.get_active_canvas`, { params: { venture: ventureId } })
    );
    return {
      ...data,
      blocks: toBlocks(data),
      block_progress: toBlockProgress(data?.block_progress),
    };
  },

  /** 1b. GET get_bmc_block_progress — standalone block progress endpoint backed by milestones. */
  async getBmcBlockProgress(
    ventureId: string
  ): Promise<Record<string, BMCBlockProgress> | undefined> {
    const data = await request<
      { block_progress?: Record<string, BMCBlockProgress> } | Record<string, BMCBlockProgress> | null
    >(api.get(`${BASE}.get_bmc_block_progress`, { params: { venture: ventureId } }));
    const raw =
      data && typeof data === 'object' && 'block_progress' in data
        ? (data as { block_progress?: unknown }).block_progress
        : data;
    return toBlockProgress(raw);
  },

  /** 2. POST add_canvas_item — adds a new item (note) to a block matching Web. */
  async addCanvasItem(payload: {
    venture: string;
    block_name: string;
    item_text: string;
    is_assumption?: number;
    source_type?: string;
  }): Promise<CanvasNote | null> {
    const body: Record<string, any> = {
      venture: payload.venture,
      block_name: payload.block_name,
      item_text: payload.item_text,
      is_assumption: payload.is_assumption ? 1 : 0,
    };
    if (payload.source_type) {
      body.source_type = payload.source_type;
    }
    const data = await request<RawNote | null>(api.post(`${BASE}.add_canvas_item`, body));
    return data && (data.row_id || data.name)
      ? toNote({ block_name: payload.block_name, ...data })
      : null;
  },

  /** 3. PUT update_canvas_item — edits an item's text or turns its Assumption flag on/off. */
  async updateCanvasItem(payload: { venture: string; row_id: string; block_name?: string; item_text?: string; is_assumption?: number }): Promise<void> {
    try {
      await request(api.put(`${BASE}.update_canvas_item`, payload));
    } catch (e: any) {
      if (e?.response?.status === 405) {
        await request(api.post(`${BASE}.update_canvas_item`, payload));
      } else {
        throw e;
      }
    }
  },

  /** 4. DELETE delete_canvas_item — removes an item from a block. */
  async deleteCanvasItem(ventureId: string, rowId: string): Promise<void> {
    try {
      await request(
        api.delete(`${BASE}.delete_canvas_item`, {
          params: { venture: ventureId, row_id: rowId },
        })
      );
    } catch (e: any) {
      if (e?.response?.status === 405) {
        await request(api.post(`${BASE}.delete_canvas_item`, { venture: ventureId, row_id: rowId }));
      } else {
        throw e;
      }
    }
  },

  /** 5. POST save_canvas_version — saves current canvas as a new version with a note. */
  async saveCanvasVersion(ventureId: string, versionNote?: string): Promise<void> {
    await request(
      api.post(`${BASE}.save_canvas_version`, {
        venture: ventureId,
        version_note: versionNote || undefined,
      })
    );
  },

  /** 6. GET get_canvas_versions — lists all saved versions for version dropdown and history. */
  async getCanvasVersions(ventureId: string): Promise<CanvasVersionSummary[]> {
    const data = await request<{ versions?: CanvasVersionSummary[] } | CanvasVersionSummary[] | null>(
      api.get(`${BASE}.get_canvas_versions`, { params: { venture: ventureId } })
    );
    const rows = Array.isArray(data) ? data : data?.versions ?? [];
    return [...rows].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0));
  },

  /** 7. GET get_canvas_version — loads one old version to view it read-only. */
  async getCanvasVersion(canvasName: string): Promise<CanvasVersionData> {
    const data = await request<(CanvasVersionData & { canvas_items?: RawNote[] }) | null>(
      api.get(`${BASE}.get_canvas_version`, { params: { name: canvasName } })
    );
    return { ...(data ?? {}), name: data?.name ?? canvasName, blocks: toBlocks(data) };
  },

  /** 8. POST restore_canvas_version — copies an old version back into the active canvas. */
  async restoreCanvasVersion(canvasName: string, versionNote?: string): Promise<void> {
    await request(
      api.post(`${BASE}.restore_canvas_version`, {
        name: canvasName,
        version_note: versionNote || undefined,
      })
    );
  },
};
