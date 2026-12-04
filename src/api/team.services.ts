import { api } from "./api.services";

/*
 * Team & Collaboration — venture collaborators, invitations and the 3-tier
 * venture permission model (1:1 parity with Web stridenex/src/services/team.services.ts):
 *   Owner  — everything, incl. inviting / changing / removing members and deleting the venture
 *   Editor — read & write (idea, canvas, milestones, tasks, assignment)
 *   Viewer — read only
 * Only the Owner and accepted Editors can be assigned tasks (`assignable_members`).
 */

const TEAM = "method/stridenex_app.entrepreneurship.doctype.venture_team_member.venture_team_member";

export const VENTURE_PERMISSIONS = ["Owner", "Editor", "Viewer"] as const;
export type VenturePermission = (typeof VENTURE_PERMISSIONS)[number];
export type CollaboratorPermission = Exclude<VenturePermission, "Owner">;
export type InvitationStatus = "Invited" | "Accepted" | "Declined";

/** Read a permission from the backend; anything unknown is treated as missing. */
export const toPermission = (v: unknown): VenturePermission | null =>
  (VENTURE_PERMISSIONS as readonly string[]).includes(v as string) ? (v as VenturePermission) : null;

export interface StudentSearchResult {
  /** Student id — send it as `student`. */
  name: string;
  student_name: string;
  email: string;
  department?: string | null;
  college?: string | null;
}

export interface TeamMemberRecord {
  /** VTM-… — the membership row id. */
  name: string;
  venture: string;
  student: string;
  student_name: string;
  student_email: string;
  role_title: string;
  permission_level: CollaboratorPermission;
  invitation_status: InvitationStatus;
  invited_on: string | null;
  joined_on?: string | null;
}

export interface AssignableMember {
  student: string;
  student_name: string;
  student_email: string;
  role_title: string;
  permission_level: VenturePermission;
}

export interface TeamMembersResponse {
  my_permission: VenturePermission;
  owner: AssignableMember | null;
  /** Owner + accepted Editors — the only people a task can be assigned to. */
  assignable_members: AssignableMember[];
  /** Collaborators (every invitation status), excluding the owner. */
  data: TeamMemberRecord[];
  total: number;
}

export interface PendingInvitation {
  name: string;
  venture: string;
  venture_name?: string | null;
  tagline?: string | null;
  industry_sector?: string | null;
  owner_name?: string | null;
  owner_email?: string | null;
  role_title: string;
  permission_level: CollaboratorPermission;
  invitation_status: "Invited";
  invited_on: string | null;
}

type FrappeMessage<T = unknown> = {
  status?: string;
  message?: string;
  data?: T;
} & Record<string, unknown>;

type Envelope<T> = {
  message?: FrappeMessage<T>;
  _server_messages?: string;
};

const FALLBACK = "Something went wrong. Please try again.";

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

function unwrapMessage<T>(resData: unknown): FrappeMessage<T> {
  const env = resData as Envelope<T> | null;
  const m = env?.message;
  if (!m || (m.status && m.status !== "success")) {
    throw new Error(
      serverMessage(env?._server_messages) ||
        (typeof m?.message === "string" ? m.message : "") ||
        FALLBACK
    );
  }
  return m;
}

async function requestMessage<T>(p: Promise<{ data: unknown }>): Promise<FrappeMessage<T>> {
  try {
    const res = await p;
    return unwrapMessage<T>(res.data);
  } catch (e: any) {
    const body = e?.response?.data as Envelope<T> | undefined;
    if (body) {
      throw new Error(
        serverMessage(body._server_messages) ||
          (typeof body.message?.message === "string" ? body.message.message : "") ||
          e?.message ||
          FALLBACK
      );
    }
    throw e;
  }
}

async function request<T>(p: Promise<{ data: unknown }>): Promise<T> {
  return (await requestMessage<T>(p)).data as T;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

/** `data` may be the list itself or wrap it under a key. */
function listOf<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  const inner = (data as Record<string, unknown> | null)?.[key];
  return Array.isArray(inner) ? (inner as T[]) : [];
}

const toCollaboratorPermission = (v: unknown): CollaboratorPermission =>
  v === "Editor" ? "Editor" : "Viewer";

const toMember = (r: Partial<TeamMemberRecord>): TeamMemberRecord => ({
  name: str(r.name),
  venture: str(r.venture),
  student: str(r.student),
  student_name: str(r.student_name) || str(r.student_email) || str(r.student),
  student_email: str(r.student_email),
  role_title: str(r.role_title),
  permission_level: toCollaboratorPermission(r.permission_level),
  invitation_status:
    r.invitation_status === "Accepted" || r.invitation_status === "Declined"
      ? r.invitation_status
      : "Invited",
  invited_on: r.invited_on ?? null,
  joined_on: r.joined_on ?? null,
});

const toAssignable = (r: Partial<AssignableMember>): AssignableMember => ({
  student: str(r.student),
  student_name: str(r.student_name) || str(r.student_email) || str(r.student),
  student_email: str(r.student_email),
  role_title: str(r.role_title),
  permission_level: toPermission(r.permission_level) ?? "Editor",
});

export const teamService = {
  /** 1. Students matching a name / email, for the invite autocomplete. */
  async searchStudents(query: string): Promise<StudentSearchResult[]> {
    const q = query.trim();
    if (!q) return [];
    const data = await request<unknown>(api.get(`${TEAM}.search_students`, { params: { query: q } }));
    return listOf<StudentSearchResult>(data, "students").map((s) => ({
      name: str(s.name),
      student_name: str(s.student_name) || str(s.email) || str(s.name),
      email: str(s.email),
      department: s.department ?? null,
      college: s.college ?? null,
    }));
  },

  /** 2. Owner, collaborators, the caller's permission and who tasks can be assigned to. */
  async getTeamMembers(ventureId: string): Promise<TeamMembersResponse> {
    const m = await requestMessage<unknown>(
      api.get(`${TEAM}.get_team_members`, { params: { venture: ventureId } })
    );
    // The extra keys sit beside `data` on `message`; tolerate them being nested under `data` too.
    const nested =
      m.data && !Array.isArray(m.data) && typeof m.data === "object" && "owner" in (m.data as object);
    const body = (nested ? m.data : m) as Record<string, unknown>;
    const rows = listOf<Partial<TeamMemberRecord>>(
      nested ? (body.data ?? body.members) : m.data,
      "members"
    ).map(toMember);
    const owner =
      body.owner && typeof body.owner === "object"
        ? toAssignable({ ...(body.owner as AssignableMember), permission_level: "Owner" })
        : null;
    return {
      my_permission: toPermission(body.my_permission) ?? "Viewer",
      owner,
      assignable_members: listOf<Partial<AssignableMember>>(body.assignable_members, "members").map(
        toAssignable
      ),
      data: rows,
      total: typeof body.total === "number" ? body.total : rows.length,
    };
  },

  /** 3. Invite a student (Owner only). Send `student` (id) or `student_email`. */
  async inviteTeamMember(payload: {
    venture: string;
    student?: string;
    student_email?: string;
    role_title: string;
    permission_level: CollaboratorPermission;
  }): Promise<TeamMemberRecord> {
    return toMember(
      (await request<Partial<TeamMemberRecord>>(api.post(`${TEAM}.invite_team_member`, payload))) ?? {}
    );
  },

  /** 4. Change a collaborator's role title or permission (Owner only). */
  async updateTeamMember(payload: {
    name: string;
    role_title?: string;
    permission_level?: CollaboratorPermission;
  }): Promise<TeamMemberRecord | null> {
    const data = await request<Partial<TeamMemberRecord> | null>(
      api.put(`${TEAM}.update_team_member`, payload)
    );
    return data && data.name ? toMember(data) : null;
  },

  /** 5. Remove a collaborator (Owner only). The backend also unassigns their tasks. */
  async removeTeamMember(name: string): Promise<void> {
    await request<unknown>(api.delete(`${TEAM}.remove_team_member`, { params: { name } }));
  },

  /** 6. The signed-in student's open invitations. */
  async getMyInvitations(): Promise<PendingInvitation[]> {
    const data = await request<unknown>(api.get(`${TEAM}.get_my_invitations`));
    return listOf<PendingInvitation>(data, "invitations").map((i) => ({
      ...i,
      name: str(i.name),
      venture: str(i.venture),
      role_title: str(i.role_title),
      permission_level: toCollaboratorPermission(i.permission_level),
      invitation_status: "Invited",
      invited_on: i.invited_on ?? null,
    }));
  },

  /** 7. Accept or decline an invitation. */
  async respondInvitation(name: string, response: "Accepted" | "Declined"): Promise<void> {
    await request<unknown>(api.post(`${TEAM}.respond_team_invitation`, { name, response }));
  },
};
