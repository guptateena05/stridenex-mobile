import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, BASE_URL, getProfilePicture } from '@/api/api.services';
import { clearStorageQuotaCache } from '@/services/storageQuota.services';
import { handlePostLoginFcmToken, handleLogoutPushCleanup } from '@/services/pushNotification.service';

export type Role =
  | 'Student'
  | 'Mentor'
  | 'College'
  | 'Industry'
  | 'Partner'
  | 'Entrepreneur'
  | 'Instructor'
  | 'Learner'
  | null;

interface AuthUserDetails {
  full_name?: string;
  username?: string;
  user_image?: string;
  operational_profile?: Record<string, any> | null;
  roles?: string[];
  lmsDefaultRedirect?: string | null;
}

interface AuthContextType {
  role: Role;
  userFullName: string | null;
  userName: string | null;
  isAuthenticated: boolean;
  login: (role: Role, token: string, userDetails?: AuthUserDetails) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
  userImage: string | null;
  updateUserImage: (url: string) => Promise<void>;
  updateUserFullName: (name: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [role, setRole] = useState<Role>(null);
  const [userFullName, setUserFullName] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userImage, setUserImage] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        const storedRole = await AsyncStorage.getItem('role');
        const storedFullName = await AsyncStorage.getItem('userFullName');
        const storedUserName = await AsyncStorage.getItem('userName');
        const storedUserImage = await AsyncStorage.getItem('userImage');
        if (token && storedRole) {
          setIsAuthenticated(true);
          setRole(storedRole as Role);

          let effectiveFullName = storedFullName;
          if (!effectiveFullName || effectiveFullName === 'Test User') {
            const storedFirst = await AsyncStorage.getItem('userFirstName');
            const storedLast = await AsyncStorage.getItem('userLastName');
            if (storedFirst && storedFirst !== 'Test') {
              effectiveFullName = `${storedFirst} ${storedLast || ''}`.trim();
              await AsyncStorage.setItem('userFullName', effectiveFullName);
            }
          }

          setUserFullName(effectiveFullName);
          setUserName(storedUserName);
          setUserImage(storedUserImage);

          // Fetch latest profile picture in background
          getProfilePicture().then(async (latestUrl) => {
            if (latestUrl && latestUrl !== storedUserImage) {
              await AsyncStorage.setItem('userImage', latestUrl);
              setUserImage(latestUrl);
            }
          }).catch(err => console.error("Error fetching latest profile picture", err));
        }
      } catch (e) {
        console.error("Failed to fetch auth state", e);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  const login = async (newRole: Role, token: string, userDetails?: AuthUserDetails) => {
    try {
      await AsyncStorage.removeItem('has_active_student_plan');
      await AsyncStorage.setItem('token', token);
      if (newRole) {
        await AsyncStorage.setItem('role', newRole);
      }
      if (userDetails?.operational_profile) {
        await AsyncStorage.setItem('operational_profile', JSON.stringify(userDetails.operational_profile));
      } else {
        await AsyncStorage.removeItem('operational_profile');
      }
      if (Array.isArray(userDetails?.roles)) {
        await AsyncStorage.setItem('userRoles', JSON.stringify(userDetails.roles));
      } else {
        await AsyncStorage.removeItem('userRoles');
      }
      if (userDetails?.lmsDefaultRedirect) {
        await AsyncStorage.setItem('lmsDefaultRedirect', userDetails.lmsDefaultRedirect);
      } else {
        await AsyncStorage.removeItem('lmsDefaultRedirect');
      }
      if (userDetails?.full_name) {
        let nameToStore = userDetails.full_name;
        if (nameToStore === 'Test User') {
          const storedFirst = await AsyncStorage.getItem('userFirstName');
          const storedLast = await AsyncStorage.getItem('userLastName');
          if (storedFirst && storedFirst !== 'Test') {
            nameToStore = `${storedFirst} ${storedLast || ''}`.trim();
          }
        }
        await AsyncStorage.setItem('userFullName', nameToStore);
        setUserFullName(nameToStore);
      }
      if (userDetails?.username) {
        await AsyncStorage.setItem('userName', userDetails.username);
        setUserName(userDetails.username);
        // Requirement 1 & 2: Generate/retrieve FCM token after login & register with backend
        handlePostLoginFcmToken(userDetails.username).catch((err) => {
          console.warn("[Auth] Error handling post-login FCM token:", err);
        });
      }
      if (userDetails?.user_image) {
        await AsyncStorage.setItem('userImage', userDetails.user_image);
        setUserImage(userDetails.user_image);
      } else {
        // Fetch it if not provided
        getProfilePicture().then(async (latestUrl) => {
          if (latestUrl) {
            await AsyncStorage.setItem('userImage', latestUrl);
            setUserImage(latestUrl);
          }
        }).catch(err => console.error("Error fetching latest profile picture on login", err));
      }
      setRole(newRole);
      setIsAuthenticated(true);
    } catch (e) {
      console.error("Failed to save auth state", e);
    }
  };

  const updateUserFullName = async (name: string) => {
    try {
      await AsyncStorage.setItem('userFullName', name);
      setUserFullName(name);
    } catch (e) {
      console.error("Failed to save user full name", e);
    }
  };

  const updateUserImage = async (url: string) => {
    try {
      await AsyncStorage.setItem('userImage', url);
      setUserImage(url);
    } catch (e) {
      console.error("Failed to save user image", e);
    }
  };

  const logout = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token && token !== 'dummy-token') {
        try {
          await api.post('method/stridenex_app.api_stridenex_app.app.logout', {}, {
            headers: {
              'Authorization': `token ${token}`
            }
          });
        } catch (apiError) {
          console.error("Logout API error:", apiError);
        }
      }

      // Clean up push notification device token on backend (delete_device_token)
      try {
        const currentEmail =
          userName ||
          (await AsyncStorage.getItem('userName')) ||
          (await AsyncStorage.getItem('userEmail')) ||
          '';
        await handleLogoutPushCleanup(currentEmail);
      } catch (pushErr) {
        console.warn("[Auth] Error during push notification logout cleanup:", pushErr);
      }
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('role');
      await AsyncStorage.removeItem('userFullName');
      await AsyncStorage.removeItem('userName');
      await AsyncStorage.removeItem('userImage');
      await AsyncStorage.removeItem('userEmail');
      await AsyncStorage.removeItem('currentUser');
      await AsyncStorage.removeItem('has_active_student_plan');
      await AsyncStorage.removeItem('operational_profile');
      await AsyncStorage.removeItem('userRoles');
      await AsyncStorage.removeItem('lmsDefaultRedirect');
      clearStorageQuotaCache();
      setRole(null);
      setUserFullName(null);
      setUserName(null);
      setUserImage(null);
      setIsAuthenticated(false);
    } catch (e) {
      console.error("Failed to clear auth state", e);
    }
  };

  return (
    <AuthContext.Provider value={{ role, userFullName, userName, userImage, isAuthenticated, login, logout, updateUserImage, updateUserFullName, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
