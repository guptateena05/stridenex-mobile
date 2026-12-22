import { api as baseApi } from "./api.services";
import { API_BASE_URL } from "@/config/env";
import { Alert } from "@/utils/alert";
import {
  BlueAllApplicantStatus,
  BlueApplicantStatus,
  BlueApplicationDocument,
  BlueCollarCityOption,
  BlueCollarJob,
  BlueCollarJobStatus,
  BlueCollarTradeCategory,
  BlueDirectRequestStatus,
  BlueDocumentVerificationStatus,
  BlueJobApplicant,
  BlueMessageReferenceDoctype,
  BlueRequestMessage,
  BlueSentDirectRequest,
  BlueWorkerSearchItem,
  PublishBlueCollarJobPayload,
  SendBlueDirectRequestPayload,
} from "@/types/industry";

const api = {
  get: async (url: string, config?: any) => {
    try {
      return await baseApi.get(url, config);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "An unexpected error occurred");
      throw error;
    }
  },
  post: async (url: string, data?: any, config?: any) => {
    try {
      return await baseApi.post(url, data, config);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "An unexpected error occurred");
      throw error;
    }
  },
  put: async (url: string, data?: any, config?: any) => {
    try {
      return await baseApi.put(url, data, config);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "An unexpected error occurred");
      throw error;
    }
  },
  patch: async (url: string, data?: any, config?: any) => {
    try {
      return await baseApi.patch(url, data, config);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "An unexpected error occurred");
      throw error;
    }
  },
  delete: async (url: string, config?: any) => {
    try {
      return await baseApi.delete(url, config);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "An unexpected error occurred");
      throw error;
    }
  },
};

export const getIndustryByEmail = async (email: string) => {
  try {
    const response = await api.get(
      'method/stridenex_app.api_stridenex_app.industry.industry.get_industry_by_name',
      { params: { email } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching industry by email:", error);
    throw error;
  }
};

export const updateIndustry = async (email: string, companyName: string, data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.api_stridenex_app.industry.industry.update_industry?company_name=${encodeURIComponent(companyName)}`,
      {
        ...data,
        email: email
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error updating industry:", error);
    throw error;
  }
};

export const getSkillDomain = async (industry: string) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.industry_skill_domain.industry_skill_domain.get_skill_domain',
      { params: { industry } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching skill domain:", error);
    throw error;
  }
};

export const createSkillDomain = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_skill_domain.industry_skill_domain.create_skill_domain?industry=${encodeURIComponent(data.industry)}`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error creating skill domain:", error);
    throw error;
  }
};

export const updateSkillDomain = async (name: string, data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_skill_domain.industry_skill_domain.update_skill_domain?name=${encodeURIComponent(name)}`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating skill domain:", error);
    throw error;
  }
};

export const deleteSkillDomain = async (name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_skill_domain.industry_skill_domain.delete_skill_domain?name=${encodeURIComponent(name)}`
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting skill domain:", error);
    throw error;
  }
};

export const addHiringRound = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.api_stridenex_app.industry.industry.add_hiring_round`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error adding hiring round:", error);
    throw error;
  }
};

export const updateHiringRound = async (data: any) => {
  try {
    const companyName = data.industry_name || "";
    const rowName = data.row_name || "";
    const response = await api.post(
      `method/stridenex_app.api_stridenex_app.industry.industry.update_hiring_round?name=${encodeURIComponent(companyName)}&row_name=${encodeURIComponent(rowName)}`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating hiring round:", error);
    throw error;
  }
};

export const deleteHiringRound = async (companyName: string, rowName: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.api_stridenex_app.industry.industry.delete_hiring_round?name=${encodeURIComponent(companyName)}&row_name=${encodeURIComponent(rowName)}`
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting hiring round:", error);
    throw error;
  }
};

export const createSpecialization = async (specialization_name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.specialization.specialization.create_specialization`,
      { specialization_name }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating specialization:", error);
    throw error;
  }
};

export const createSkill = async (skill_name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.student.student.create_skill`,
      { skill_name }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating skill:", error);
    throw error;
  }
};

export const createDesignation = async (designation_name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.job_function.job_function.create_designation`,
      { designation_name }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating designation:", error);
    throw error;
  }
};

export const getSkillDomainMaster = async () => getMasterData("Skill");
export const getDesignationMaster = async () => getMasterData("Designation");
export const getDomainMaster = async () => getMasterData("Domain");

export const createDomain = async (domain: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.sub_domain.sub_domain.create_domain`,
      { domain }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating domain:", error);
    throw error;
  }
};

export const createSubDomain = async (sub_domain: string, domain: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.sub_domain.sub_domain.create_sub_domain`,
      { sub_domain, domain }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating sub domain:", error);
    throw error;
  }
};

export const getMasterData = async (doctype: string, additionalPayload: any = {}) => {
  try {
    const payload = {
      doctype,
      page: additionalPayload.page !== undefined ? additionalPayload.page : 1,
      search: additionalPayload.search !== undefined ? additionalPayload.search : "",
      ...additionalPayload
    };
    const url = `method/stridenex_app.api_stridenex_app.college.master.get_master_data?page=${payload.page}&search=${encodeURIComponent(payload.search)}&doctype=${doctype}`;
    const response = await api.post(url, payload);
    const responseData = response.data;
    let arr = [];
    if (responseData && responseData.data && Array.isArray(responseData.data.data)) {
      arr = responseData.data.data;
    } else if (responseData && responseData.data && Array.isArray(responseData.data)) {
      arr = responseData.data;
    } else if (responseData && responseData.message && Array.isArray(responseData.message)) {
      arr = responseData.message;
    } else if (responseData && responseData.message && responseData.message.data && Array.isArray(responseData.message.data)) {
      arr = responseData.message.data;
    }
    return { data: arr, message: arr, pagination: responseData?.data?.pagination || responseData?.message?.pagination };
  } catch (error) {
    console.error(`Error fetching master data for ${doctype}:`, error);
    throw error;
  }
};
export const getApplicationStatusCount = async (industry: string) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.internship_application.internship_application.get_application_status_count',
      { params: { industry } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching application status count:", error);
    throw error;
  }
};
export const getProjectList = async (industry: string) => {
  try {
    const response = await api.get(
      `method/stridenex_app.stridenex_app.doctype.industry_project.industry_project.get_project_list?industry=${encodeURIComponent(industry)}`
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching project list:", error);
    throw error;
  }
};

export const createProject = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_project.industry_project.create_project`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error creating project:", error);
    throw error;
  }
};

export const updateProject = async (name: string, data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_project.industry_project.update_project?name=${encodeURIComponent(name)}`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating project:", error);
    throw error;
  }
};

export const deleteProject = async (projectName: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_project.industry_project.inactive_project?project_name=${encodeURIComponent(projectName)}`
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting project:", error);
    throw error;
  }
};

export const getProjectApplicationCount = async (industry: string) => {
  try {
    const countRes = await api.get(
      'method/stridenex_app.stridenex_app.doctype.student_applications.student_applications.get_applications_count',
      { params: { opportunity_type: "Project", industry } }
    ).catch(() => null);

    if (countRes) {
      const resPayload = (countRes as any)?.data || countRes;
      const data = resPayload?.data || resPayload?.message?.data || resPayload?.message || resPayload;
      if (typeof data === "object" && data !== null) {
        const total = Object.values(data).reduce((acc: number, val: any) => acc + (typeof val === "number" ? val : 0), 0);
        return { data: { total_applications: total }, message: { total_applications: total } };
      }
    }

    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.student_project_enrollment.student_project_enrollment.get_application_count_by_industry',
      { params: { industry } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching project application count:", error);
    return { data: { total_applications: 0 }, message: { total_applications: 0 } };
  }
};

export const getInternshipList = async (industry: string) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.internship.internship.get_internship_list',
      { params: { industry } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching internship list:", error);
    throw error;
  }
};

export const createInternship = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.internship.internship.create_internship`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error creating internship:", error);
    throw error;
  }
};

export const updateInternship = async (name: string, data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.internship.internship.update_internship?name=${encodeURIComponent(name)}`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating internship:", error);
    throw error;
  }
};

export const deleteInternship = async (internshipName: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.internship.internship.inactive_internship?name=${encodeURIComponent(internshipName)}`
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting internship:", error);
    throw error;
  }
};

export const createCourse = async (course_name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.courses.courses.create_course`,
      { course_name }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating course:", error);
    throw error;
  }
};

export const createDepartment = async (department_name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.college_department.college_department.create_department`,
      { department_name }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating department:", error);
    throw error;
  }
};

export const getStudentApplicationList = async (industry: string) => {
  try {
    const response = await api.get(
      `method/stridenex_app.stridenex_app.doctype.internship_application.internship_application.get_student_application_list`,
      { params: { industry } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching student application list:", error);
    throw error;
  }
};

export const getFindTalentList = async (params: {
  search?: string;
  College?: string;
  current_year?: string;
  skill?: string;
  sort_by?: string;
  page?: number;
  page_size?: number;
}) => {
  try {
    let url = `method/stridenex_app.stridenex_app.doctype.student.student.get_student_list?page=${params.page || 1}&page_size=${params.page_size || 20}`;
    if (params.search) {
      url += `&search=${encodeURIComponent(params.search)}`;
    }
    if (params.College) {
      url += `&College=${encodeURIComponent(params.College)}`;
    }
    if (params.current_year) {
      url += `&current_year=${encodeURIComponent(params.current_year)}`;
    }
    if (params.skill) {
      url += `&skill=${encodeURIComponent(params.skill)}`;
    }
    if (params.sort_by) {
      url += `&sort_by=${encodeURIComponent(params.sort_by)}`;
    }
    const response = await api.get(url);
    return response.data;
  } catch (error) {
    console.error("Error fetching student list:", error);
    throw error;
  }
};

export const getStudentByEmail = async (emailId: string) => {
  try {
    const response = await api.get(
      `method/stridenex_app.api_stridenex_app.student.student.get_student_by_email`,
      { params: { email_id: emailId } }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching student by email:", error);
    throw error;
  }
};

export const updateApplicationStatus = async (name: string, status: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.student_applications.student_applications.update_application_status`,
      { name, status }
    );
    return response.data;
  } catch (error) {
    console.error("Error updating application status:", error);
    throw error;
  }
};

export const getProjectApplicationList = async (industry: string, projectName?: string) => {
  try {
    const filters: any = {};
    if (industry) filters.industry = industry;
    if (projectName) filters.project = projectName;
    
    console.log("[DEBUG] Fetching Project Apps with filters:", JSON.stringify(filters));

    const doctype = "Student Project Enrollment";
    const url = `method/stridenex_app.api_stridenex_app.college.master.get_master_data?page=1&search=&doctype=${doctype}`;
    const response = await api.post(
      url,
      { 
        doctype,
        filters,
        fields: ["name", "student", "project", "industry", "status", "applied_on", "resume"]
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching project application list:", error);
    throw error;
  }
};

export const updateProjectApplicationStatus = async (payload: { name: string, industry: string, status: string }) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.student_project_enrollment.student_project_enrollment.update_student_project_enrollment`,
      payload
    );
    return response.data;
  } catch (error) {
    console.error("Error updating project application status:", error);
    throw error;
  }
};

export const generateEmailTemplate = async (industry: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.recruitment_outreach_template.recruitment_outreach_template.generate_email_template`,
      { industry }
    );
    return response.data;
  } catch (error) {
    console.error("Error generating email template:", error);
    throw error;
  }
};

export const getInvitationTemplate = async (industry: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.recruitment_outreach_template.recruitment_outreach_template.get_invitation_template`,
      { industry }
    );
    return response.data;
  } catch (error) {
    console.error("Error getting invitation template:", error);
    throw error;
  }
};

export const createJobProfile = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_job_profile.industry_job_profile.create_job_profile`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error creating job profile:", error);
    throw error;
  }
};

export const updateJobProfile = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.industry_job_profile.industry_job_profile.update_job_profile`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating job profile:", error);
    throw error;
  }
};

export const getJobProfiles = async (industry?: string) => {
  try {
    const response = await api.get(
      `method/stridenex_app.stridenex_app.doctype.industry_job_profile.industry_job_profile.get_job_profiles`,
      { params: industry ? { industry } : {} }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching job profiles:", error);
    throw error;
  }
};

export const uploadFile = async (file: { uri: string; type: string; name: string }) => {
  try {
    const formData = new FormData();
    formData.append("file", {
      uri: file.uri,
      type: file.type,
      name: file.name,
    } as any);
    formData.append("is_private", "0");
    
    const response = await api.post(
      "method/upload_file",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error uploading file:", error);
    throw error;
  }
};

export const getApplications = async (params: {
  opportunity_type: string;
  industry: string;
  project?: string;
  proect?: string;
  internship?: string;
  job_profile?: string;
}) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.student_applications.student_applications.get_applications',
      { params }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching applications:", error);
    throw error;
  }
};

export const getAllDropdownData = async (params: {
  opportunity_type: string;
  industry: string;
}) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.student_applications.student_applications.get_all_dropdown_data',
      { params }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching dropdown data:", error);
    throw error;
  }
};

export const getApplicationsCount = async (params: {
  opportunity_type: string;
  industry: string;
  project?: string;
  proect?: string;
  internship?: string;
  job_profile?: string;
}) => {
  try {
    const response = await api.get(
      'method/stridenex_app.stridenex_app.doctype.student_applications.student_applications.get_applications_count',
      { params }
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching applications count:", error);
    throw error;
  }
};

export interface OfferTemplatePayload {
  template_name: string;
  template_code: string;
  link_ewqm: string;
  select_egwf: string;
  status: string;
  subject: string;
  salutation: string;
  body: string;
  compensation_type: string;
  compensation_amount: number;
  currency: string;
  duration: string;
  effective_from: string;
  effective_to: string;
}

export const createOfferTemplate = async (data: OfferTemplatePayload) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.offer_template.offer_template.create_offer_template`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error creating offer template:", error);
    throw error;
  }
};

export const getOfferTemplates = async (industry?: string) => {
  try {
    let url = `method/stridenex_app.stridenex_app.doctype.offer_template.offer_template.get_offer_templates`;
    if (industry) {
      url += `?industry=${encodeURIComponent(industry)}`;
    }
    const response = await api.get(url);
    return response.data;
  } catch (error) {
    console.error("Error fetching offer templates:", error);
    throw error;
  }
};

export const updateOfferTemplate = async (data: any) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.offer_template.offer_template.update_offer_template`,
      data
    );
    return response.data;
  } catch (error) {
    console.error("Error updating offer template:", error);
    throw error;
  }
};

export const deleteOfferTemplate = async (name: string) => {
  try {
    const response = await api.post(
      `method/stridenex_app.stridenex_app.doctype.offer_template.offer_template.delete_offer_template`,
      { name }
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting offer template:", error);
    throw error;
  }
};

function unwrapBlueEnvelope<T>(raw: any): T {
  const envelope = raw?.message;
  if (envelope && typeof envelope === "object") {
    if (envelope.status === "error") {
      throw new Error(envelope.message || "Operation failed");
    }
    if ("data" in envelope) {
      return envelope.data as T;
    }
  }
  return (raw?.data ?? raw?.message ?? raw) as T;
}

export const getBlueCollarTradeCategories = async (): Promise<BlueCollarTradeCategory[]> => {
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.doctype.trade_category.trade_category.get_trade_categories"
  );
  const data = unwrapBlueEnvelope<BlueCollarTradeCategory[]>(response.data);
  return Array.isArray(data) ? data : [];
};

export const getBlueCollarCities = async (
  search = "",
  limit = 20
): Promise<BlueCollarCityOption[]> => {
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.doctype.worker_profile.worker_profile.get_cities",
    { params: { search: search.trim(), limit } }
  );
  const data = unwrapBlueEnvelope<BlueCollarCityOption[]>(response.data);
  return Array.isArray(data) ? data : [];
};

// 4.1 Publish Blue-Collar Job (Industry Role)
export const publishBlueCollarJob = async (
  payload: PublishBlueCollarJobPayload
): Promise<BlueCollarJob> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.industry_bridge.publish_job",
    payload
  );
  return unwrapBlueEnvelope<BlueCollarJob>(response.data);
};

// 4.2 Get Industry Blue-Collar Jobs (Industry Role)
export const getIndustryBlueCollarJobs = async (params?: {
  status?: BlueCollarJobStatus;
  limit?: number;
  offset?: number;
}): Promise<BlueCollarJob[]> => {
  const queryParams: Record<string, string | number> = {
    limit: params?.limit ?? 20,
    offset: params?.offset ?? 0,
  };
  if (params?.status) {
    queryParams.status = params.status;
  }
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.industry_bridge.get_industry_blue_jobs",
    { params: queryParams }
  );
  const data = unwrapBlueEnvelope<any>(response.data);
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.jobs)) return data.jobs;
  return [];
};

// 4.3 Close Blue-Collar Job (Industry Role)
export const closeBlueCollarJob = async (
  job_profile: string
): Promise<{ name: string; status: string; is_active: number }> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.industry_bridge.close_job",
    { job_profile }
  );
  return unwrapBlueEnvelope<{ name: string; status: string; is_active: number }>(
    response.data
  );
};

// Phase 3 - 4.1 Get Job Applicants (Industry Role)
export const getBlueJobApplicants = async (params: {
  job_profile: string;
  status?: BlueAllApplicantStatus;
  limit?: number;
  offset?: number;
}): Promise<BlueJobApplicant[]> => {
  const queryParams: Record<string, string | number> = {
    job_profile: params.job_profile,
    limit: params.limit ?? 20,
    offset: params.offset ?? 0,
  };
  if (params.status) {
    queryParams.status = params.status;
  }
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.industry_bridge.get_job_applicants",
    { params: queryParams }
  );
  const data = unwrapBlueEnvelope<BlueJobApplicant[]>(response.data);
  return Array.isArray(data) ? data : [];
};

// Phase 3 - 4.2 Update Application Status (Industry Role)
export const updateBlueApplicationStatus = async (payload: {
  application_id: string;
  status: BlueApplicantStatus;
  industry_remarks?: string;
}): Promise<{
  name: string;
  status: string;
  industry_remarks?: string;
  status_updated_on?: string;
}> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.industry_bridge.update_application_status",
    payload
  );
  return unwrapBlueEnvelope<{
    name: string;
    status: string;
    industry_remarks?: string;
    status_updated_on?: string;
  }>(response.data);
};

// Phase 3 - 4.3 Verify Application Document (Industry Role)
export const verifyBlueApplicationDocument = async (payload: {
  application_id: string;
  document_id: string;
  verification_status: BlueDocumentVerificationStatus;
  verification_remarks?: string;
}): Promise<{
  application_id: string;
  document_id: string;
  document_type: string;
  verification_status: string;
  verified_by_user?: string;
  verified_on?: string;
  verification_remarks?: string;
}> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.industry_bridge.verify_application_document",
    payload
  );
  return unwrapBlueEnvelope(response.data);
};

// Phase 3 - 5.1 Search Workers (Industry Role)
export const searchBlueWorkers = async (params?: {
  trade?: string;
  city?: string;
  availability?: "Available for Work" | "Busy / On Assignment";
  min_exp?: number;
  max_exp?: number;
  max_pay?: number;
  lat?: number;
  lng?: number;
  radius_km?: number;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: BlueWorkerSearchItem[]; total: number }> => {
  const queryParams: Record<string, string | number> = {
    limit: params?.limit ?? 20,
    offset: params?.offset ?? 0,
  };
  if (params?.trade) queryParams.trade = params.trade;
  if (params?.city) queryParams.city = params.city;
  if (params?.availability) queryParams.availability = params.availability;
  if (params?.min_exp != null) queryParams.min_exp = params.min_exp;
  if (params?.max_exp != null) queryParams.max_exp = params.max_exp;
  if (params?.max_pay != null) queryParams.max_pay = params.max_pay;
  if (params?.lat != null) queryParams.lat = params.lat;
  if (params?.lng != null) queryParams.lng = params.lng;
  if (params?.radius_km != null) queryParams.radius_km = params.radius_km;
  if (params?.search) queryParams.search = params.search;

  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.industry_bridge.search_workers",
    { params: queryParams }
  );
  const items = unwrapBlueEnvelope<BlueWorkerSearchItem[]>(response.data);
  const total = Number(
    response.data?.message?.total ?? (Array.isArray(items) ? items.length : 0)
  );
  return {
    items: Array.isArray(items) ? items : [],
    total,
  };
};

// Phase 3 - 5.2 Send Direct Request / Formal Job Offer (Industry Role)
export const sendBlueDirectRequest = async (
  payload: SendBlueDirectRequestPayload
): Promise<{
  name: string;
  request_kind: string;
  worker: string;
  role_title: string;
  status: string;
  start_date: string;
  expires_on?: string;
}> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.industry_bridge.send_direct_request",
    payload
  );
  return unwrapBlueEnvelope(response.data);
};

// Phase 3 - 5.3 Get Sent Direct Requests (Industry Role)
export const getSentBlueDirectRequests = async (params?: {
  status?: BlueDirectRequestStatus;
  limit?: number;
  offset?: number;
}): Promise<BlueSentDirectRequest[]> => {
  const queryParams: Record<string, string | number> = {
    limit: params?.limit ?? 20,
    offset: params?.offset ?? 0,
  };
  if (params?.status) queryParams.status = params.status;
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.industry_bridge.get_sent_direct_requests",
    { params: queryParams }
  );
  const data = unwrapBlueEnvelope<BlueSentDirectRequest[]>(response.data);
  return Array.isArray(data) ? data : [];
};

// Phase 3 - 6.3 Send Message (Worker or Industry)
export const sendBlueRequestMessage = async (payload: {
  reference_doctype?: BlueMessageReferenceDoctype;
  reference_name: string;
  message_text: string;
}): Promise<BlueRequestMessage> => {
  const response = await baseApi.post(
    "method/stridenex_app.stridenex_blue.doctype.industry_direct_request.industry_direct_request.send_request_message",
    {
      reference_doctype:
        payload.reference_doctype || "Industry Direct Request",
      reference_name: payload.reference_name,
      message_text: payload.message_text,
    }
  );
  return unwrapBlueEnvelope<BlueRequestMessage>(response.data);
};

// Phase 3 - 6.4 Get Message Thread (Worker or Industry)
export const getBlueRequestMessages = async (params: {
  reference_doctype?: BlueMessageReferenceDoctype;
  reference_name: string;
  limit?: number;
  offset?: number;
}): Promise<BlueRequestMessage[]> => {
  const response = await baseApi.get(
    "method/stridenex_app.stridenex_blue.doctype.industry_direct_request.industry_direct_request.get_request_messages",
    {
      params: {
        reference_doctype:
          params.reference_doctype || "Industry Direct Request",
        reference_name: params.reference_name,
        limit: params.limit ?? 50,
        offset: params.offset ?? 0,
      },
    }
  );
  const data = unwrapBlueEnvelope<BlueRequestMessage[]>(response.data);
  return Array.isArray(data) ? data : [];
};

// Industry View / Download Shared Application Document API
export const buildIndustryApplicationDocUrl = (params: {
  application_id: string;
  document_id?: string;
  file_type?: "resume";
  download?: 0 | 1;
}): string => {
  const apiBase =
    (typeof baseApi.defaults.baseURL === "string" && baseApi.defaults.baseURL) ||
    API_BASE_URL;
  const normalizedBase = apiBase.replace(/\/?$/, "/");
  const queryParts = [
    `application_id=${encodeURIComponent(params.application_id)}`,
  ];
  if (params.file_type) {
    queryParts.push(`file_type=${encodeURIComponent(params.file_type)}`);
  } else if (params.document_id) {
    queryParts.push(`document_id=${encodeURIComponent(params.document_id)}`);
  }
  queryParts.push(`download=${params.download ?? 0}`);
  return `${normalizedBase}method/stridenex_app.stridenex_blue.industry_bridge.download_application_document?${queryParts.join("&")}`;
};

export type BlueDocItem = BlueApplicationDocument;

export type OrgUserType = "Industry" | "College" | "Mentor";

export interface MemberQuotaInfo {
  active_package?: string | null;
  max_users: number;
  active_users: number;
  remaining_users?: number;
  can_add_more?: boolean;
  is_locked?: boolean;
  quota_message?: string | null;
}

export interface IndustryMember {
  row_id?: number | string | null;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  designation?: string | null;
  member_user?: string | null;
  email?: string | null;
  user?: string | null;
  contact_no?: string | null;
  member_type?: string | null;
  is_owner?: boolean | number;
  is_active?: boolean;
  enabled?: number;
}

export const getIndustryMembers = async (
  orgName?: string,
  userType: OrgUserType = "Industry"
) => {
  const safeName = (orgName || "").trim();
  if (!safeName) {
    return {
      status: 200,
      message: "No organization name provided",
      data: [],
      total_members: 0,
    };
  }

  try {
    const response = await baseApi.get(
      "method/stridenex_app.api_stridenex_app.industry.industry.get_industry_members",
      {
        params: {
          name: safeName,
          user_type: userType,
          company_name: safeName,
          industry: safeName,
        },
      }
    );
    return response.data;
  } catch (getError: any) {
    const status = getError?.status || getError?.response?.status;
    const msg = String(getError?.message || "");
    if (
      status === 403 ||
      status === 405 ||
      status === 417 ||
      msg.includes("Not permitted") ||
      msg.toLowerCase().includes("method not allowed")
    ) {
      const response = await baseApi.post(
        "method/stridenex_app.api_stridenex_app.industry.industry.get_industry_members",
        {
          name: safeName,
          user_type: userType,
          company_name: safeName,
          industry: safeName,
        }
      );
      return response.data;
    }
    throw getError;
  }
};

export interface StorageQuotaStatus {
  is_restricted: boolean;
  org_type: string | null;
  org_name: string | null;
  admin_email: string | null;
  quota_gb: number | null;
  quota_mb: number | null;
  used_bytes: number;
  used_mb: number;
  remaining_mb: number | null;
  percent_used: number;
  can_upload: boolean;
  can_create_course: boolean;
}

export const getStorageQuotaStatus = async (): Promise<StorageQuotaStatus | null> => {
  try {
    const response = await baseApi.get(
      "method/stridenex_app.storage_quota.get_storage_quota_status"
    );
    const raw = response.data?.message ?? response.data?.data ?? response.data ?? {};
    if (!raw || typeof raw !== "object") return null;
    const toNum = (v: any): number | null => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    return {
      is_restricted: Boolean(raw.is_restricted),
      org_type: raw.org_type ?? null,
      org_name: raw.org_name ?? null,
      admin_email: raw.admin_email ?? null,
      quota_gb: toNum(raw.quota_gb),
      quota_mb: toNum(raw.quota_mb),
      used_bytes: toNum(raw.used_bytes) ?? 0,
      used_mb: toNum(raw.used_mb) ?? 0,
      remaining_mb: toNum(raw.remaining_mb),
      percent_used: toNum(raw.percent_used) ?? 0,
      can_upload: Boolean(raw.can_upload),
      can_create_course: Boolean(raw.can_create_course),
    };
  } catch (err) {
    console.warn("Unable to load storage quota status:", err);
    return null;
  }
};

export const addIndustryMember = async (payload: {
  user_type: OrgUserType;
  first_name: string;
  last_name?: string | null;
  salutation?: string | null;
  designation?: string;
  contact_no?: string | null;
  member_user: string;
  member_type?: string;
  name: string;
  row_id?: number | string | null;
  password?: string | null;
  user_password?: string | null;
  new_password?: string | null;
}) => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.industry.industry.add_industry_member",
    payload
  );
  return response.data;
};

export const updateIndustryMember = async (payload: {
  user_type: OrgUserType;
  first_name: string;
  last_name?: string | null;
  salutation?: string | null;
  designation?: string;
  contact_no?: string | null;
  member_user: string;
  member_type?: string;
  name: string;
  row_id?: number | string | null;
  password?: string | null;
  user_password?: string | null;
  new_password?: string | null;
}) => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.industry.industry.update_industry_member",
    payload
  );
  return response.data;
};

export const removeIndustryMember = async (payload: {
  user_type: OrgUserType | string;
  name: string;
  row_id?: number | string | null;
  member_user?: string;
}) => {
  const body: Record<string, any> = {
    user_type: payload.user_type,
    name: payload.name,
    row_id: payload.row_id,
  };
  if (payload.member_user) {
    body.member_user = payload.member_user;
  }
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.industry.industry.remove_industry_member",
    body
  );
  return response.data;
};

export const toggleMemberStatus = async (payload: {
  user_type: OrgUserType;
  name: string;
  member_email: string;
  row_id?: number | string | null;
  target_status?: boolean;
}) => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.industry.industry.toggle_member_status",
    payload
  );
  return response.data?.message || response.data?.data || response.data;
};

export const getStudentSkillLedger = async (studentEmail: string) => {
  const response = await api.post(
    "method/nexedu.skill_ledger.doctype.student_skill.student_skill.get_skill_ledger",
    { student: studentEmail }
  );
  return response.data;
};

export const addSkillEndorsement = async (payload: {
  student_skill: string;
  endorsed_level: "Beginner" | "Intermediate" | "Advanced";
  endorser_role?: string;
  endorser_company?: string;
  comment?: string;
}) => {
  const response = await api.post(
    "method/nexedu.skill_ledger.doctype.skill_endorsement.skill_endorsement.add_endorsement",
    {
      ...payload,
      endorser_role: payload.endorser_role || "Industry",
    }
  );
  return response.data;
};


