export interface IndustryRole {
  name?: string;
  role: string;
  duration: string | number;
  semester: string;
  description: string | null;
  available_positions: number;
}

export interface HiringRound {
  name?: string;
  round: string;
  based_on: string;
  duration: number;
}

export interface IndustryData {
  name?: string;
  company_name: string;
  about: string | null;
  business_type?: string;
  other_business_type?: string;
  industry_sector?: string;
  other_industry_sector?: string;
  headquarters?: string | null;
  city?: string;
  district?: string;
  tahsil?: string;
  state?: string;
  country?: string;
  employee_head_count?: string;
  cin?: string | null;
  gst_number?: string | null;
  turn_over_in_cr?: string | number | null;
  internship_per_year?: string | number | null;
  average_fresher_recruited_per_year?: string | number | null;
  company_website?: string | null;
  status?: string;
  specializations?: any[]; // Array of { specialization: string }
  location?: {
    address_line_1: string;
    address_line_2?: string;
    pincode: string;
    city?: string;
    district?: string;
    tahsil?: string;
    state?: string;
    country?: string;
    latitude?: number | null;
    longitude?: number | null;
    map_link?: string;
  };
  operating_hours?: Array<{
    day: string;
    opening_time: string;
    closing_time: string;
    is_closed: number;
  }>;
  required_roles?: IndustryRole[];
  hiring_process?: HiringRound[];
}

export type BlueCollarTargetPlatform = 'Blue-Collar Portal' | 'Both';
export type BlueCollarWorkType = 'Full-Time' | 'Contract' | 'Daily Wage';
export type BlueCollarShiftType = 'Day Shift' | 'Night Shift' | 'Rotational';
export type BlueCollarPayUnit = 'Per Month' | 'Per Day';
export type BlueCollarJobStatus = 'Open' | 'Closed' | 'Draft' | 'Expired';

export interface BlueCollarTradeCategory {
  name: string;
  trade_name: string;
  trade_code?: string | null;
  icon_name?: string | null;
}

export interface BlueCollarCityOption {
  name: string;
}

export interface PublishBlueCollarJobPayload {
  job_title: string;
  job_description: string;
  trade_category: string;
  target_platform?: BlueCollarTargetPlatform;
  work_type?: BlueCollarWorkType;
  shift_type?: BlueCollarShiftType;
  pay_unit?: BlueCollarPayUnit;
  shift_timing?: string;
  duration_label?: string;
  experience?: string;
  location?: string;
  site_city?: string;
  site_latitude?: number;
  site_longitude?: number;
  salary_from?: number;
  salary_to?: number;
  openings?: number;
  last_date?: string;
  facilities_provided?: string;
  safety_requirements?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
}

export interface BlueCollarJob {
  name: string;
  job_title: string;
  job_description?: string;
  industry?: string;
  target_platform?: BlueCollarTargetPlatform | string;
  trade_category: string;
  work_type?: BlueCollarWorkType | string;
  shift_type?: BlueCollarShiftType | string;
  shift_timing?: string;
  duration_label?: string;
  experience?: string;
  location?: string;
  site_city?: string;
  site_latitude?: number | null;
  site_longitude?: number | null;
  salary_from?: number | null;
  salary_to?: number | null;
  pay_unit?: BlueCollarPayUnit | string;
  openings?: number | null;
  last_date?: string | null;
  facilities_provided?: string;
  safety_requirements?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  status: BlueCollarJobStatus | string;
  is_active?: number;
  published_on?: string;
  applicant_count?: number;
}

// Phase 3: Blue-Collar Applicants, Document Verification, Worker Discovery, Direct Requests & Messaging

export type BlueApplicantStatus =
  | "Under Review"
  | "Shortlisted"
  | "Site Trial / Call"
  | "Offer"
  | "Hired"
  | "Rejected";

export type BlueAllApplicantStatus = "Applied" | BlueApplicantStatus | "Withdrawn";

export type BlueDocumentVerificationStatus =
  | "Pending"
  | "Under Review"
  | "Verified"
  | "Rejected";

export interface BlueApplicationDocument {
  name: string;
  document_type: string;
  masked_number?: string | null;
  document_file?: string | null;
  verification_status: BlueDocumentVerificationStatus | string;
  verified_by_user?: string | null;
  verified_on?: string | null;
  verification_remarks?: string | null;
}

export interface BlueJobApplicant {
  name: string;
  worker: string;
  worker_name: string;
  mobile_no?: string | null;
  primary_trade?: string | null;
  years_of_experience?: number | null;
  city?: string | null;
  availability_status?: string | null;
  status: BlueAllApplicantStatus | string;
  expected_pay?: number | null;
  available_from?: string | null;
  application_date?: string | null;
  industry_remarks?: string | null;
  resume?: string | null;
  application_documents: BlueApplicationDocument[];
}

export interface BlueWorkerSearchItem {
  name: string;
  full_name: string;
  primary_trade?: string | null;
  years_of_experience?: number | null;
  headline?: string | null;
  availability_status?: string | null;
  expected_pay_amount?: number | null;
  expected_pay_unit?: string | null;
  preferred_shift?: string | null;
  city?: string | null;
  area_locality?: string | null;
  distance_km?: number | null;
}

export type BlueDirectRequestKind = "Direct Request" | "Formal Job Offer";
export type BlueDirectRequestStatus = "Pending" | "Accepted" | "Declined" | "Expired";

export interface SendBlueDirectRequestPayload {
  worker: string;
  request_kind?: BlueDirectRequestKind;
  job_profile?: string;
  role_title: string;
  offered_pay_display: string;
  offered_pay_amount?: number;
  pay_unit?: BlueCollarPayUnit;
  start_date: string;
  duration_text?: string;
  work_site: string;
  sent_by_name?: string;
  expires_on?: string;
  supervisor_note?: string;
  reporting_instructions?: string;
}

export interface BlueSentDirectRequest {
  name: string;
  request_kind: BlueDirectRequestKind | string;
  worker: string;
  worker_name?: string | null;
  primary_trade?: string | null;
  worker_city?: string | null;
  job_profile?: string | null;
  role_title: string;
  offered_pay_display?: string | null;
  offered_pay_amount?: number | null;
  pay_unit?: string | null;
  start_date?: string | null;
  duration_text?: string | null;
  work_site?: string | null;
  expires_on?: string | null;
  supervisor_note?: string | null;
  reporting_instructions?: string | null;
  status: BlueDirectRequestStatus | string;
  responded_on?: string | null;
  creation?: string | null;
}

export type BlueMessageReferenceDoctype =
  | "Industry Direct Request"
  | "Worker Job Application";

export interface BlueRequestMessage {
  name: string;
  reference_doctype?: BlueMessageReferenceDoctype | string;
  reference_name?: string;
  sender_user?: string;
  sender_type: "Worker" | "Industry" | string;
  message_text: string;
  sent_at: string;
}

