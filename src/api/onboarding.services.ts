import { api } from "./api.services";

export interface College {
    name: string;
    college_name: string;
    status: string;
    registration_number: string;
    approved_status: string;
    college_code: string | null;
    university: string | null;
    college_type: string | null;
    website: string | null;
    is_active: number;
    country: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    taluka: string | null;
    approved_status_workflow: string | null;
    tahsil: string | null;
}

export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  mobile_no: string;
  email_id: string;
  stream: string;
  courses_type: Array<{ course_type: string }>;
  college: string;
  other_college?: string;
  course: string;
  department: string;
  academic_year: string;
  semester: string;
  current_year?: string;
  date_of_birth: string;
  skill: Array<{ skill: string }>;
  career_interest: Array<{ career_interest: string }>;
  github?: string;
  linkedin?: string;
  resume?: { uri: string; type: string; name: string } | null;
}

export interface OtpResponse {
    message: string;
    data?: string;
}

export interface EmailOtpResponse {
    message: {
        status: string;
        message: string;
    };
}

export interface OtpVerification {
    message: string;
    data: {
        success: boolean;
    };
}

// Send mobile OTP
export const sendMobileOTP = async (mobileNo: string, email: string): Promise<OtpResponse> => {
    try {
        const response = await api.get(
            `method/stridenex_app.api_stridenex_app.app.send_mobile_otp`,
            {
                params: {
                    mobile_no: mobileNo,
                    email: email
                }
            }
        );
        return response.data;
    } catch (error) {
        console.error("Error sending mobile OTP:", error);
        throw error;
    }
};

// Verify mobile OTP
export const verifyMobileOTP = async (mobileNo: string, otp: string, email: string): Promise<any> => {
    try {
        const response = await api.get(
            `method/stridenex_app.api_stridenex_app.app.validate_mobile_otp?mobile_no=${encodeURIComponent(mobileNo)}&otp=${encodeURIComponent(otp)}&email=${encodeURIComponent(email)}`
        );
        return response.data;
    } catch (error) {
        console.error("Error verifying mobile OTP:", error);
        throw error;
    }
};

// ============ NEW WHATSAPP OTP APIS ============

export const sendWhatsappOTP = async (mobileNo: string): Promise<OtpResponse> => {
    try {
        const mobile_number = mobileNo.length === 10 ? `91${mobileNo}` : mobileNo;
        const response = await api.post(
            `method/stridenex_app.api_stridenex_app.whatspp.send_verification_otp`,
            { mobile_number }
        );
        return response.data;
    } catch (error) {
        console.error("Error sending WhatsApp OTP:", error);
        throw error;
    }
};

export const verifyWhatsappOTP = async (mobileNo: string, otp: string): Promise<any> => {
    try {
        const mobile_number = mobileNo.length === 10 ? `91${mobileNo}` : mobileNo;
        const response = await api.post(
            `method/stridenex_app.api_stridenex_app.whatspp.verify_verification_otp`,
            { mobile_number, otp }
        );
        return response.data;
    } catch (error) {
        console.error("Error verifying WhatsApp OTP:", error);
        throw error;
    }
};

// Send email OTP
export const sendEmailOTP = async (email: string): Promise<EmailOtpResponse> => {
    try {
        const response = await api.get(
            `method/stridenex_app.api_stridenex_app.app.send_email_otp?email=${encodeURIComponent(email)}`
        );
        return response.data;
    } catch (error) {
        console.error("Error sending email OTP:", error);
        throw error;
    }
};

// Verify email OTP
export const verifyEmailOTP = async (email: string, otp: string): Promise<any> => {
    try {
        const response = await api.get(
            `method/stridenex_app.api_stridenex_app.app.validate_email_otp?email=${encodeURIComponent(email)}&otp=${encodeURIComponent(otp)}`
        );
        return response.data;
    } catch (error) {
        console.error("Error verifying email OTP:", error);
        throw error;
    }
};

export const createStudent = async (payload: any) => {
  try {
    const formData = new FormData();
    
    // Append all fields to FormData
    Object.keys(payload).forEach(key => {
      const value = payload[key];
      
      if (value === null || value === undefined) return;
      
      // Handle file upload for resume (React Native format)
      if (key === 'resume' && value && typeof value === 'object') {
        formData.append('resume', {
          uri: value.uri,
          type: value.type || 'application/pdf',
          name: value.name || 'resume.pdf',
        } as any);
      } 
      // Handle arrays that need to be sent as JSON strings
      else if (key === 'courses_type' || key === 'skill' || key === 'career_interest') {
        formData.append(key, JSON.stringify(value));
      } 
      // Handle all other fields
      else {
        formData.append(key, String(value));
      }
    });

    const response = await api.post(
      `method/stridenex_app.api_stridenex_app.student.student.create_student`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json',
        },
      }
    );
    
    return response.data;
  } catch (error) {
    console.error("Error creating student:", error);
    throw error;
  }
};

export interface AccountDeletionUser {
  email?: string;
  full_name?: string;
  user_types?: string[];
}

export interface AccountDeletionPreview {
  user?: AccountDeletionUser;
  can_delete: boolean;
  blockers?: any[];
  warnings?: any[];
  will_be_deleted?: any;
  will_be_retained?: any;
}

export interface RequestWebDeletionOtpResponse {
  success?: boolean;
  status?: number;
  message?: string;
  email?: string;
  expires_in_minutes?: number;
  expires_in_seconds?: number;
}

export interface VerifyWebDeletionOtpResponse {
  success: boolean;
  status?: number;
  deletion_token: string;
  expires_in_seconds?: number;
  expires_in_minutes?: number;
  preview: AccountDeletionPreview;
  message?: string;
}

export interface ConfirmAccountDeletionPayload {
  confirm_text: string;
  reason?: string;
  email?: string;
  deletion_token?: string;
}

export interface ConfirmAccountDeletionResponse {
  success?: boolean;
  status?: number;
  message?: string;
  receipt?: any;
  deleted_at?: string;
  [key: string]: any;
}

const unwrapAccountDeletionPayload = (res: any) => {
  const level1 =
    res &&
    typeof res === "object" &&
    res.message &&
    typeof res.message === "object" &&
    !Array.isArray(res.message)
      ? res.message
      : res;

  if (
    level1 &&
    typeof level1 === "object" &&
    level1.data &&
    typeof level1.data === "object" &&
    !Array.isArray(level1.data)
  ) {
    return {
      ...level1.data,
      status: level1.status,
      message:
        typeof level1.message === "string"
          ? level1.message
          : level1.data.message,
    };
  }
  return level1;
};

/** In-App Preview (Authenticated) */
export const getAccountDeletionPreview = async (): Promise<AccountDeletionPreview> => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.account_deletion.get_account_deletion_preview",
    {}
  );
  return unwrapAccountDeletionPayload(response.data);
};

/** Web Link — Step 1: Request 6-digit OTP (Guest) */
export const requestWebDeletionOtp = async (
  email: string
): Promise<RequestWebDeletionOtpResponse> => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.account_deletion.request_web_deletion_otp",
    { email }
  );
  return unwrapAccountDeletionPayload(response.data);
};

/** Web Link — Step 2: Verify OTP & Get Preview (Guest) */
export const verifyWebDeletionOtp = async (
  email: string,
  otp: string
): Promise<VerifyWebDeletionOtpResponse> => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.account_deletion.verify_web_deletion_otp",
    { email, otp }
  );
  return unwrapAccountDeletionPayload(response.data);
};

/** Confirm Account Deletion (Both In-App & Web) */
export const confirmAccountDeletion = async (
  payload: ConfirmAccountDeletionPayload
): Promise<ConfirmAccountDeletionResponse> => {
  const response = await api.post(
    "method/stridenex_app.api_stridenex_app.account_deletion.confirm_account_deletion",
    payload
  );
  return unwrapAccountDeletionPayload(response.data);
};
