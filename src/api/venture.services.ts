import { api } from "./api.services";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface ApiVenture {
  name: string; // e.g. "VEN-2026-00002"
  venture_name: string;
  tagline: string | null;
  student_owner: string;
  stage: string; // e.g. "Discovery", "Ideation", "Validation", "Development", "Launch Ready"
  status: string; // "Active" | "Archived" | string
  industry_sector: string | null;
  archetype?: string | null;
  created_on?: string;
  overall_progress: number;
  active_canvas?: string | null;
  active_template?: string | null;
  creation?: string;
  modified?: string;
}

export interface ApiVentureIdea {
  name: string; // e.g. "IDEA-2026-00001"
  idea_title?: string;
  title?: string;
  description?: string;
  problem_statement?: string;
  target_audience?: string;
  venture?: string;
  student_owner?: string;
  stage?: string;
  status?: string;
  clarity_score?: number;
  creation?: string;
  modified?: string;
}

export interface ApiVentureMilestone {
  name: string; // e.g. "MS-2026-00001"
  milestone_title?: string;
  title?: string;
  venture?: string;
  description?: string;
  stage?: string;
  status?: 'Completed' | 'In progress' | 'Upcoming' | 'Pending' | string;
  target_date?: string;
  completion_date?: string;
  progress?: number;
  creation?: string;
  modified?: string;
}

export interface ApiStoryChapter {
  name: string; // e.g. "VSC-1"
  chapter_number: number;
  title: string;
  mapped_bmc_block: string;
  is_mandatory: number;
  mentor_prompt: string;
  guidance_tip: string;
  default_choice_chips: string | string[];
}

export interface CreateVenturePayload {
  venture_name: string;
  industry_sector?: string | null;
  archetype?: string | null;
  tagline?: string | null;
  stage?: string;
  student_owner?: string;
}

export interface StoryAnswerPayloadItem {
  chapter_number: number;
  chapter_ref?: string;
  question_key?: string;
  mapped_bmc_block: string;
  student_answer: string;
  selected_chips?: string;
  synced_to_canvas?: number;
}

export interface UpdateVenturePayload {
  name: string;
  venture_name?: string;
  tagline?: string | null;
  student_owner?: string;
  stage?: string;
  status?: string;
  industry_sector?: string | null;
  archetype?: string | null;
  overall_progress?: number;
  active_canvas?: string | null;
  active_template?: string | null;
  story_answers?: StoryAnswerPayloadItem[];
}

/**
 * 1. Get Ventures list
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture.venture.get_ventures
 */
export const getVentures = async (params?: {
  start?: number;
  page_length?: number;
}): Promise<ApiVenture[]> => {
  try {
    const queryParams = {
      start: params?.start ?? 0,
      page_length: params?.page_length ?? 100,
    };
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture.venture.get_ventures",
      { params: queryParams }
    );

    const messageData = response.data?.message;
    if (messageData?.data?.ventures && Array.isArray(messageData.data.ventures)) {
      return messageData.data.ventures;
    }
    if (messageData?.ventures && Array.isArray(messageData.ventures)) {
      return messageData.ventures;
    }
    if (Array.isArray(messageData?.data)) {
      return messageData.data;
    }
    if (Array.isArray(messageData)) {
      return messageData;
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching ventures:", error);
    throw error;
  }
};

/**
 * 2. Create Venture
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture.venture.create_venture
 */
export const createVenture = async (data: CreateVenturePayload): Promise<any> => {
  try {
    let studentOwner = data.student_owner;
    if (!studentOwner) {
      studentOwner =
        (await AsyncStorage.getItem("userName")) ||
        (await AsyncStorage.getItem("userEmail")) ||
        undefined;
    }

    const payload: any = {
      venture_name: data.venture_name,
      tagline: data.tagline ?? null,
      stage: data.stage || "Discovery",
      status: "Active",
      industry_sector: data.industry_sector ?? null,
      archetype: data.archetype || null,
    };
    if (studentOwner) {
      payload.student_owner = studentOwner;
    }

    const response = await api.post(
      "method/stridenex_app.entrepreneurship.doctype.venture.venture.create_venture",
      payload
    );
    return response.data?.message?.data ?? response.data?.message?.venture ?? response.data?.message ?? response.data;
  } catch (error) {
    console.error("Error creating venture:", error);
    throw error;
  }
};

/**
 * 3. Get Venture Details
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture.venture.get_venture_details
 */
export const getVentureDetails = async (name: string): Promise<any> => {
  try {
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture.venture.get_venture_details",
      { params: { name } }
    );
    return response.data?.message?.data?.venture ?? response.data?.message?.data ?? response.data?.message?.venture ?? response.data?.message ?? response.data;
  } catch (error) {
    console.error("Error getting venture details:", error);
    throw error;
  }
};

/**
 * 4. Update Venture
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture.venture.update_venture
 * HTTP Method: PUT (Must match web and Frappe whitelist)
 * Note: Do NOT include student_owner or stage in update payload!
 */
export const updateVenture = async (data: UpdateVenturePayload): Promise<any> => {
  try {
    const payload: Record<string, any> = {
      name: data.name,
    };
    if (data.venture_name !== undefined) {
      payload.venture_name = data.venture_name;
    }
    if (data.tagline !== undefined) {
      payload.tagline = data.tagline ?? null;
    }
    if (data.industry_sector !== undefined) {
      payload.industry_sector = data.industry_sector ?? null;
    }
    if (data.archetype !== undefined) {
      payload.archetype = data.archetype ?? null;
    }
    if (data.status !== undefined) {
      payload.status = data.status;
    }
    if (data.stage !== undefined) {
      payload.stage = data.stage;
    }
    if (data.overall_progress !== undefined) {
      payload.overall_progress = data.overall_progress;
    }
    if (data.active_canvas !== undefined) {
      payload.active_canvas = data.active_canvas;
    }
    if (data.active_template !== undefined) {
      payload.active_template = data.active_template;
    }
    if (data.story_answers !== undefined) {
      payload.story_answers = data.story_answers;
    }

    const response = await api.put(
      "method/stridenex_app.entrepreneurship.doctype.venture.venture.update_venture",
      payload
    );
    return response.data?.message?.data ?? response.data?.message?.venture ?? response.data?.message ?? response.data;
  } catch (error) {
    console.error("Error updating venture:", error);
    throw error;
  }
};

/**
 * 5. Delete Venture
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture.venture.delete_venture
 * HTTP Method: DELETE (Must match web and Frappe whitelist)
 */
export const deleteVenture = async (name: string): Promise<any> => {
  try {
    const response = await api.delete(
      "method/stridenex_app.entrepreneurship.doctype.venture.venture.delete_venture",
      { params: { name } }
    );
    return response.data?.message?.data ?? response.data?.message ?? response.data;
  } catch (error) {
    console.error("Error deleting venture:", error);
    throw error;
  }
};

/**
 * 6. Get Venture Ideas
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_idea.venture_idea.get_venture_ideas
 */
export const getVentureIdeas = async (params?: {
  venture?: string;
  student_owner?: string;
  start?: number;
  page_length?: number;
}): Promise<ApiVentureIdea[]> => {
  try {
    let studentOwner = params?.student_owner;
    if (!studentOwner) {
      studentOwner =
        (await AsyncStorage.getItem("userEmail")) ||
        (await AsyncStorage.getItem("userName")) ||
        undefined;
    }

    const queryParams = {
      ...params,
      ...(studentOwner ? { student_owner: studentOwner } : {}),
    };

    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_idea.venture_idea.get_venture_ideas",
      { params: queryParams }
    );

    const messageData = response.data?.message;
    if (messageData?.data?.ideas && Array.isArray(messageData.data.ideas)) {
      return messageData.data.ideas;
    }
    if (messageData?.ideas && Array.isArray(messageData.ideas)) {
      return messageData.ideas;
    }
    if (messageData?.data && Array.isArray(messageData.data)) {
      return messageData.data;
    }
    if (Array.isArray(messageData)) {
      return messageData;
    }
    return [];
  } catch (error) {
    // Try POST fallback
    try {
      const postResponse = await api.post(
        "method/stridenex_app.entrepreneurship.doctype.venture_idea.venture_idea.get_venture_ideas",
        params || {}
      );
      const postMsg = postResponse.data?.message;
      if (postMsg?.data?.ideas && Array.isArray(postMsg.data.ideas)) {
        return postMsg.data.ideas;
      }
      if (postMsg?.ideas && Array.isArray(postMsg.ideas)) {
        return postMsg.ideas;
      }
      if (postMsg?.data && Array.isArray(postMsg.data)) {
        return postMsg.data;
      }
      if (Array.isArray(postMsg)) {
        return postMsg;
      }
    } catch (postErr) {
      console.warn("Error in getVentureIdeas (POST fallback):", postErr);
    }
    console.error("Error fetching venture ideas:", error);
    throw error;
  }
};

/**
 * 7. Get Venture Milestones
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_milestone.venture_milestone.get_venture_milestones
 */
export const getVentureMilestones = async (params?: {
  venture?: string;
  student_owner?: string;
  status?: string;
  start?: number;
  page_length?: number;
}): Promise<ApiVentureMilestone[]> => {
  try {
    let studentOwner = params?.student_owner;
    if (!studentOwner) {
      studentOwner =
        (await AsyncStorage.getItem("userEmail")) ||
        (await AsyncStorage.getItem("userName")) ||
        undefined;
    }

    const queryParams = {
      ...params,
      ...(studentOwner ? { student_owner: studentOwner } : {}),
    };

    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_milestone.venture_milestone.get_venture_milestones",
      { params: queryParams }
    );

    const messageData = response.data?.message;
    if (messageData?.data?.milestones && Array.isArray(messageData.data.milestones)) {
      return messageData.data.milestones;
    }
    if (messageData?.milestones && Array.isArray(messageData.milestones)) {
      return messageData.milestones;
    }
    if (messageData?.data && Array.isArray(messageData.data)) {
      return messageData.data;
    }
    if (Array.isArray(messageData)) {
      return messageData;
    }
    return [];
  } catch (error) {
    // Try POST fallback
    try {
      const postResponse = await api.post(
        "method/stridenex_app.entrepreneurship.doctype.venture_milestone.venture_milestone.get_venture_milestones",
        params || {}
      );
      const postMsg = postResponse.data?.message;
      if (postMsg?.data?.milestones && Array.isArray(postMsg.data.milestones)) {
        return postMsg.data.milestones;
      }
      if (postMsg?.milestones && Array.isArray(postMsg.milestones)) {
        return postMsg.milestones;
      }
      if (postMsg?.data && Array.isArray(postMsg.data)) {
        return postMsg.data;
      }
      if (Array.isArray(postMsg)) {
        return postMsg;
      }
    } catch (postErr) {
      console.warn("Error in getVentureMilestones (POST fallback):", postErr);
    }
    console.error("Error fetching venture milestones:", error);
    throw error;
  }
};

/**
 * 8. Delete Venture Idea
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_idea.venture_idea.delete_venture_idea
 * HTTP Method: DELETE (Must match web and Frappe whitelist)
 */
export const deleteVentureIdea = async (name: string): Promise<any> => {
  try {
    const response = await api.delete(
      "method/stridenex_app.entrepreneurship.doctype.venture_idea.venture_idea.delete_venture_idea",
      { params: { name } }
    );
    return response.data?.message?.data ?? response.data?.message ?? response.data;
  } catch (error) {
    console.error("Error deleting venture idea:", error);
    throw error;
  }
};

export interface MasterPagination {
  page: number;
  page_size: number;
  total_count: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

/**
 * 9. Get Master Industry Sectors
 * Endpoint: method/stridenex_app.api_stridenex_app.college.master.get_master_data
 * Body: {"doctype":"Industry Sector", "page": 1, "search": ""}
 */
export const getMasterIndustrySectors = async (
  page = 1,
  search = ""
): Promise<{ data: string[]; pagination: MasterPagination }> => {
  try {
    const payload = {
      doctype: "Industry Sector",
      page,
      search,
    };
    const url = `method/stridenex_app.api_stridenex_app.college.master.get_master_data?page=${page}&search=${encodeURIComponent(
      search
    )}&doctype=Industry Sector`;
    const response = await api.post(url, payload);
    const responseData = response.data;

    let rawList: any[] = [];
    if (responseData?.data?.data && Array.isArray(responseData.data.data)) {
      rawList = responseData.data.data;
    } else if (responseData?.data && Array.isArray(responseData.data)) {
      rawList = responseData.data;
    } else if (responseData?.message?.data && Array.isArray(responseData.message.data)) {
      rawList = responseData.message.data;
    } else if (responseData?.message && Array.isArray(responseData.message)) {
      rawList = responseData.message;
    }

    const stringList = rawList
      .map((item) => (typeof item === "string" ? item : item?.name || item?.label || ""))
      .filter(Boolean);

    const rawPagination =
      responseData?.data?.pagination || responseData?.message?.pagination;

    const pagination: MasterPagination = {
      page: rawPagination?.page ?? page,
      page_size: rawPagination?.page_size ?? 20,
      total_count: rawPagination?.total_count ?? stringList.length,
      total_pages:
        rawPagination?.total_pages ??
        (rawPagination?.total_count
          ? Math.ceil(rawPagination.total_count / (rawPagination.page_size || 20))
          : 1),
      has_next: rawPagination?.has_next === true,
      has_prev: rawPagination?.has_prev === true,
    };

    return { data: stringList, pagination };
  } catch (error) {
    console.error("Error fetching Industry Sector master data:", error);
    const fallbackList = [
      "HR & Recruitment",
      "Food & Beverage",
      "Energy & Power",
      "Hospitality & Tourism",
      "Agriculture & Agro Products",
      "Retail & E-commerce",
      "Construction & Infrastructure",
      "Education & Training",
      "Information Services",
      "Research & Development",
      "Healthcare & Pharma:",
      "Financial Services",
      "Utilities",
      "Manufacturing",
    ].filter((item) =>
      search ? item.toLowerCase().includes(search.toLowerCase()) : true
    );
    return {
      data: fallbackList,
      pagination: {
        page: 1,
        page_size: 20,
        total_count: fallbackList.length,
        total_pages: 1,
        has_next: false,
        has_prev: false,
      },
    };
  }
};

/**
 * 7. Get Story Chapters
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_story_chapter.venture_story_chapter.get_story_chapters
 */
export const getStoryChapters = async (): Promise<ApiStoryChapter[]> => {
  try {
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_story_chapter.venture_story_chapter.get_story_chapters"
    );
    const msg = response.data?.message;
    let rawRows: ApiStoryChapter[] = [];
    if (msg?.data && Array.isArray(msg.data)) {
      rawRows = msg.data;
    } else if (Array.isArray(msg)) {
      rawRows = msg;
    } else if (response.data?.data && Array.isArray(response.data.data)) {
      rawRows = response.data.data;
    }

    const BMC_ORDER = [
      'Customer Segments',
      'Value Propositions',
      'Channels',
      'Customer Relationships',
      'Revenue Streams',
      'Key Resources',
      'Key Activities',
      'Key Partnerships',
      'Cost Structure',
    ];
    const rank = (c: ApiStoryChapter) => {
      const idx = BMC_ORDER.findIndex((o) =>
        (c.mapped_bmc_block || '').toLowerCase().includes(o.toLowerCase())
      );
      return idx >= 0 ? idx : BMC_ORDER.length;
    };
    return [...rawRows].sort((a, b) => rank(a) - rank(b) || a.chapter_number - b.chapter_number);
  } catch (error) {
    console.warn("Error fetching story chapters:", error);
    return [];
  }
};

export interface CanvasPayloadItem {
  block_name?: string;
  bmc_block?: string;
  item_text: string;
  description?: string;
  is_assumption?: number;
  source_type?: string;
  order_index?: number;
}

export interface CreateBmcCanvasPayload {
  venture: string;
  is_active?: number;
  canvas_items: CanvasPayloadItem[];
}

export interface CreateBmcCanvasResponseData {
  canvas_name: string;
  venture: string;
  version_number: number;
  is_active: number;
  total_items_count: number;
  assumptions_count: number;
  canvas_items: Array<{
    name: string;
    owner?: string;
    creation?: string;
    modified?: string;
    modified_by?: string;
    docstatus?: number;
    idx?: number;
    block_name: string;
    item_text: string;
    is_assumption: number;
    source_type?: string;
    order_index?: number;
    parent?: string;
    parentfield?: string;
    parenttype?: string;
    doctype?: string;
  }>;
}

export interface CanvasItem {
  name: string; // row_id
  owner?: string;
  creation?: string;
  modified?: string;
  modified_by?: string;
  docstatus?: number;
  idx?: number;
  block_name: string;
  item_text: string;
  is_assumption: number;
  source_type?: string;
  order_index?: number;
  parent?: string;
  parentfield?: string;
  parenttype?: string;
  doctype?: string;
}

export interface BmcCanvasData {
  name?: string;
  canvas_name?: string;
  venture: string;
  version_number?: number;
  is_active?: number;
  total_items_count?: number;
  assumptions_count?: number;
  version_note?: string;
  canvas_items?: CanvasItem[];
  creation?: string;
  modified?: string;
}

export interface CanvasVersionSummary {
  name: string; // e.g. "BMC-VEN-2026-00008-V4"
  canvas_name?: string;
  venture: string;
  version_number: number;
  is_active: number;
  version_note?: string;
  total_items_count?: number;
  assumptions_count?: number;
  creation?: string;
  modified?: string;
}

/**
 * 8. Create BMC Canvas
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.create_bmc_canvas
 */
export const createBmcCanvas = async (payload: CreateBmcCanvasPayload): Promise<any> => {
  try {
    const response = await api.post(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.create_bmc_canvas",
      payload
    );
    const msg = response.data?.message;
    if (msg?.data) {
      return msg.data;
    }
    if (msg) {
      return msg;
    }
    return response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error creating BMC canvas:", error);
    throw error;
  }
};

/**
 * 1. Get Active Canvas
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_active_canvas
 * HTTP Method: GET
 */
export const getActiveCanvas = async (venture: string): Promise<BmcCanvasData | null> => {
  try {
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_active_canvas",
      { params: { venture } }
    );
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? null;
  } catch (error) {
    console.error("Error fetching active canvas:", error);
    throw error;
  }
};

/**
 * 2. Add Canvas Item
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.add_canvas_item
 * HTTP Method: POST
 */
export interface AddCanvasItemPayload {
  venture: string;
  block_name: string;
  item_text: string;
  is_assumption: number;
  source_type?: string;
  story_answer_ref?: string | null;
}

export const addCanvasItem = async (payload: AddCanvasItemPayload): Promise<any> => {
  try {
    const response = await api.post(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.add_canvas_item",
      payload
    );
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error adding canvas item:", error);
    throw error;
  }
};

/**
 * 3. Update Canvas Item
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.update_canvas_item
 * HTTP Method: PUT
 */
export interface UpdateCanvasItemPayload {
  venture: string;
  row_id: string;
  block_name: string;
  item_text: string;
  is_assumption: number;
  source_type?: string;
  story_answer_ref?: string | null;
}

export const updateCanvasItem = async (payload: UpdateCanvasItemPayload): Promise<any> => {
  try {
    let response;
    try {
      response = await api.put(
        "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.update_canvas_item",
        payload
      );
    } catch (putErr) {
      response = await api.post(
        "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.update_canvas_item",
        payload
      );
    }
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error updating canvas item:", error);
    throw error;
  }
};

/**
 * 4. Delete Canvas Item
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.delete_canvas_item
 * HTTP Method: DELETE
 */
export interface DeleteCanvasItemParams {
  venture: string;
  row_id: string;
}

export const deleteCanvasItem = async (params: DeleteCanvasItemParams): Promise<any> => {
  try {
    let response;
    try {
      response = await api.delete(
        "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.delete_canvas_item",
        {
          params: { venture: params.venture, row_id: params.row_id },
          data: { venture: params.venture, row_id: params.row_id },
        }
      );
    } catch (delErr) {
      response = await api.post(
        "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.delete_canvas_item",
        params
      );
    }
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error deleting canvas item:", error);
    throw error;
  }
};

/**
 * 5. Save Canvas Version
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.save_canvas_version
 * HTTP Method: POST
 */
export interface SaveCanvasVersionPayload {
  venture: string;
  version_note?: string;
}

export const saveCanvasVersion = async (payload: SaveCanvasVersionPayload): Promise<any> => {
  try {
    const response = await api.post(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.save_canvas_version",
      payload
    );
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error saving canvas version:", error);
    throw error;
  }
};

/**
 * 6. Get Canvas Versions
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_canvas_versions
 * HTTP Method: GET
 */
export const getCanvasVersions = async (venture: string): Promise<CanvasVersionSummary[]> => {
  try {
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_canvas_versions",
      { params: { venture } }
    );
    const msg = response.data?.message;
    const raw = msg?.data?.versions ?? msg?.data ?? msg?.versions ?? msg ?? response.data?.data ?? [];
    return Array.isArray(raw) ? raw : [];
  } catch (error) {
    console.error("Error fetching canvas versions:", error);
    return [];
  }
};

/**
 * 7. Get Canvas Version
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_canvas_version
 * HTTP Method: GET
 */
export const getCanvasVersion = async (name: string): Promise<BmcCanvasData | null> => {
  try {
    const response = await api.get(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.get_canvas_version",
      { params: { name } }
    );
    const msg = response.data?.message;
    return msg?.data?.canvas ?? msg?.data ?? msg ?? response.data?.data ?? null;
  } catch (error) {
    console.error("Error fetching canvas version:", error);
    throw error;
  }
};

/**
 * 8. Restore Canvas Version
 * Endpoint: method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.restore_canvas_version
 * HTTP Method: POST
 */
export interface RestoreCanvasVersionPayload {
  name: string;
  version_note?: string;
}

export const restoreCanvasVersion = async (payload: RestoreCanvasVersionPayload): Promise<any> => {
  try {
    const response = await api.post(
      "method/stridenex_app.entrepreneurship.doctype.venture_bmc_canvas.venture_bmc_canvas.restore_canvas_version",
      payload
    );
    const msg = response.data?.message;
    return msg?.data ?? msg ?? response.data?.data ?? response.data;
  } catch (error) {
    console.error("Error restoring canvas version:", error);
    throw error;
  }
};
