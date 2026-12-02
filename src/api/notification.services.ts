import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, BASE_URL } from "./api.services";

export type NotificationScope = "main" | "venturelab";

const SCOPE_BASE: Record<NotificationScope, string> = {
  main: "method/stridenex_app.api_stridenex_app.notification",
  venturelab: "method/stridenex_app.entrepreneurship.notifications",
};

export interface Notification {
  name: string;
  subject: string;
  type?: string;
  email_content: string | null;
  document_type?: string;
  document_name?: string;
  from_user?: string | null;
  creation: string;
  read: number;
  link?: string;
  href?: string;
}

export interface NotificationPagination {
  page: number;
  page_size: number;
  total: number;
  unread_count: number;
}

export interface NotificationResponse {
  message: {
    status?: string;
    user?: string;
    unread_count?: number;
    count?: number;
    total?: number;
    page?: number;
    limit?: number;
    pagination?: NotificationPagination;
    data: Notification[];
  };
}

export interface GetNotificationsParams {
  scope?: NotificationScope;
  page?: number;
  limit?: number;
  unreadOnly?: 0 | 1;
  documentType?: string;
}

export const getNotifications = async ({
  scope = "main",
  page = 1,
  limit = 20,
  unreadOnly = 0,
  documentType,
}: GetNotificationsParams = {}): Promise<NotificationResponse> => {
  try {
    const base = SCOPE_BASE[scope];
    const params: Record<string, string | number> = {
      page,
      limit: Math.min(Math.max(limit, 1), 100),
      unread_only: unreadOnly,
    };
    if (documentType) {
      params.document_type = documentType;
    }

    const response = await api.get(`${base}.get_notifications`, { params });
    return response.data;
  } catch (error) {
    console.error(`[${scope}] Error fetching notifications:`, error);
    throw error;
  }
};

export const markNotificationAsRead = async (
  notificationId: string,
  scope: NotificationScope = "main"
): Promise<void> => {
  const base = SCOPE_BASE[scope];
  try {
    await api.post(`${base}.mark_as_seen`, {
      notification_name: notificationId,
    });
  } catch (postErr: any) {
    if (postErr?.response?.status === 405) {
      await api.get(`${base}.mark_as_seen`, {
        params: { notification_name: notificationId },
      });
    } else {
      console.error(`[${scope}] Error marking notification as read:`, postErr);
      throw postErr;
    }
  }
};

// Backwards-compatible alias for existing callers
export const markNotificationAsSeen = markNotificationAsRead;

export const markAllNotificationsAsRead = async (
  scope: NotificationScope = "main"
): Promise<void> => {
  const base = SCOPE_BASE[scope];
  try {
    await api.post(`${base}.mark_all_as_seen`, {});
  } catch (postErr: any) {
    if (postErr?.response?.status === 405) {
      await api.get(`${base}.mark_all_as_seen`);
    } else {
      console.error(`[${scope}] Error marking all notifications as read:`, postErr);
      throw postErr;
    }
  }
};

export const registerDeviceToken = async (
  fcmToken: string,
  ownerEmail?: string
): Promise<boolean> => {
  try {
    const effectiveEmail =
      ownerEmail ||
      (await AsyncStorage.getItem("userName")) ||
      (await AsyncStorage.getItem("userEmail")) ||
      "";

    const storedToken = await AsyncStorage.getItem("token");

    // Guard: Do not register if user is not logged in / email is empty
    if (!effectiveEmail || !storedToken || storedToken === "dummy-token") {
      console.log("[save_device_token] User is not logged in. Skipping API call.");
      return false;
    }

    const payload: {
      fcm_token: string;
      platform: string;
      owner_email: string;
    } = {
      fcm_token: fcmToken,
      platform: Platform.OS, // "android" or "ios"
      owner_email: effectiveEmail,
    };

    console.log("==========================================");
    console.log("[save_device_token] CALLING API:");
    console.log("[save_device_token] URL:", `${BASE_URL}method/stridenex_app.api_stridenex_app.notification.save_device_token`);
    console.log("[save_device_token] PAYLOAD:", JSON.stringify(payload, null, 2));
    console.log("==========================================");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Authorization": `token ${storedToken.trim()}`,
    };

    const response = await api.post(
      "method/stridenex_app.api_stridenex_app.notification.save_device_token",
      payload,
      { headers }
    );

    console.log("[save_device_token] SUCCESS RESPONSE:", response?.data);
    return true;
  } catch (error: any) {
    console.warn(
      "[save_device_token] Failed to register device token with backend:",
      error?.response?.data || error?.message || error
    );
    throw error;
  }
};

export const unregisterDeviceToken = async (
  fcmToken?: string,
  ownerEmail?: string
): Promise<boolean> => {
  try {
    const effectiveEmail =
      ownerEmail ||
      (await AsyncStorage.getItem("userName")) ||
      (await AsyncStorage.getItem("userEmail")) ||
      "";

    const effectiveToken =
      fcmToken ||
      (await AsyncStorage.getItem("fcm_device_token")) ||
      (await AsyncStorage.getItem("fcm_last_synced_token")) ||
      "";

    if (!effectiveToken || !effectiveEmail) {
      console.log("[delete_device_token] No active token or user email to delete. Skipping.");
      return false;
    }

    const payload: {
      fcm_token: string;
      platform: string;
      owner_email: string;
    } = {
      fcm_token: effectiveToken,
      platform: Platform.OS,
      owner_email: effectiveEmail,
    };

    console.log("==========================================");
    console.log("[delete_device_token] CALLING API:");
    console.log("[delete_device_token] URL:", `${BASE_URL}method/stridenex_app.api_stridenex_app.notification.delete_device_token`);
    console.log("[delete_device_token] PAYLOAD:", JSON.stringify(payload, null, 2));
    console.log("==========================================");

    const storedToken = await AsyncStorage.getItem("token");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (storedToken && storedToken !== "dummy-token") {
      headers["Authorization"] = `token ${storedToken.trim()}`;
    }

    const response = await api.post(
      "method/stridenex_app.api_stridenex_app.notification.delete_device_token",
      payload,
      { headers }
    );

    console.log("[delete_device_token] SUCCESS RESPONSE:", response?.data);
    return true;
  } catch (error: any) {
    console.warn(
      "[delete_device_token] Failed to delete device token from backend:",
      error?.response?.data || error?.message || error
    );
    return false;
  }
};
