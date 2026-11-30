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

export interface ActiveCanvasData {
  name: string;
  venture: string;
  version_number: number;
  version_label?: string;
  is_active: number;
  total_items_count: number;
  assumptions_count: number;
  blocks: CanvasNoteBlocks;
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

/** Every endpoint answers { message: { status, message, data } }. */
function unwrap<T>(res: any): T {
  const m = res?.data?.message ?? res?.message;
  if (m && typeof m === "object" && "status" in m && m.status && m.status !== "success") {
    throw new Error(m?.message || "Something went wrong. Please try again.");
  }
  if (m?.data !== undefined) return m.data as T;
  if (m !== undefined) return m as T;
  return (res?.data?.data ?? res?.data ?? res) as T;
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

export const canvasService = {
  /** 1. GET get_active_canvas — loads the venture's current canvas and its items. */
  async getActiveCanvas(ventureId: string): Promise<ActiveCanvasData> {
    const res = await api.get(`${BASE}.get_active_canvas`, { params: { venture: ventureId } });
    const data = unwrap<ActiveCanvasData & { canvas_items?: RawNote[] }>(res);
    return { ...data, blocks: toBlocks(data) };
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
    const res = await api.post(`${BASE}.add_canvas_item`, body);
    const data = unwrap<RawNote | null>(res);
    return data && (data.row_id || data.name)
      ? toNote({ block_name: payload.block_name, ...data })
      : null;
  },

  /** 3. PUT update_canvas_item — edits an item's text or turns its Assumption flag on/off. */
  async updateCanvasItem(payload: { venture: string; row_id: string; block_name?: string; item_text?: string; is_assumption?: number }): Promise<void> {
    try {
      await api.put(`${BASE}.update_canvas_item`, payload);
    } catch {
      await api.post(`${BASE}.update_canvas_item`, payload);
    }
  },

  /** 4. DELETE delete_canvas_item — removes an item from a block. */
  async deleteCanvasItem(ventureId: string, rowId: string): Promise<void> {
    try {
      await api.delete(`${BASE}.delete_canvas_item`, {
        params: { venture: ventureId, row_id: rowId },
        data: { venture: ventureId, row_id: rowId },
      });
    } catch {
      await api.post(`${BASE}.delete_canvas_item`, { venture: ventureId, row_id: rowId });
    }
  },

  /** 5. POST save_canvas_version — saves current canvas as a new version with a note. */
  async saveCanvasVersion(ventureId: string, versionNote?: string): Promise<void> {
    await api.post(`${BASE}.save_canvas_version`, {
      venture: ventureId,
      version_note: versionNote || undefined,
    });
  },

  /** 6. GET get_canvas_versions — lists all saved versions for version dropdown and history. */
  async getCanvasVersions(ventureId: string): Promise<CanvasVersionSummary[]> {
    const res = await api.get(`${BASE}.get_canvas_versions`, { params: { venture: ventureId } });
    const data = unwrap<{ versions?: CanvasVersionSummary[] } | CanvasVersionSummary[] | null>(res);
    const rows = Array.isArray(data) ? data : data?.versions ?? [];
    return [...rows].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0));
  },

  /** 7. GET get_canvas_version — loads one old version to view it read-only. */
  async getCanvasVersion(canvasName: string): Promise<CanvasVersionData> {
    const res = await api.get(`${BASE}.get_canvas_version`, { params: { name: canvasName } });
    const data = unwrap<(CanvasVersionData & { canvas_items?: RawNote[] }) | null>(res);
    return { ...(data ?? {}), name: data?.name ?? canvasName, blocks: toBlocks(data) };
  },

  /** 8. POST restore_canvas_version — copies an old version back into the active canvas. */
  async restoreCanvasVersion(canvasName: string, versionNote?: string): Promise<void> {
    await api.post(`${BASE}.restore_canvas_version`, {
      name: canvasName,
      version_note: versionNote || undefined,
    });
  },
};
