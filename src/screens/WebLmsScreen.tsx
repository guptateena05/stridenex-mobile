import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  View,
  StyleSheet,
  StatusBar,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { SITE_URL } from '@/config/env';
import { RootStackParamList } from '@/navigation/types';

const DEFAULT_LMS_URL = `${SITE_URL}/lms/courses?source=mobile`;

const STRIDENEX_RETURN_PATHS = [
  '/student/dashboard',
  '/college/dashboard',
  '/industry/dashboard',
  '/mentor/dashboard',
  '/partner',
  '/student',
  '/college',
  '/industry',
  '/mentor',
  '/dashboard',
];

const isStrideNexReturnUrl = (rawUrl?: string): boolean => {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname.toLowerCase();

    // Check explicit dashboard/portal prefixes
    if (STRIDENEX_RETURN_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
      return true;
    }

    // If navigated on stridenex domain but away from /lms
    if (
      (parsed.hostname.includes('stridenex') || parsed.hostname.includes('quantcloud')) &&
      !path.startsWith('/lms') &&
      !path.startsWith('/api') &&
      !path.startsWith('/assets') &&
      !path.startsWith('/_next')
    ) {
      return true;
    }
    return false;
  } catch {
    return STRIDENEX_RETURN_PATHS.some((prefix) => rawUrl.includes(prefix));
  }
};

const WebLmsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<RootStackParamList, 'WebLms'>>();
  const { userName, userFullName, userImage, role, logout } = useAuth();

  const [targetUrl, setTargetUrl] = useState(route?.params?.url || DEFAULT_LMS_URL);
  const [injectedScript, setInjectedScript] = useState('');
  const [isReady, setIsReady] = useState(false);

  const webViewRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  const hasReturnedRef = useRef(false);
  const isLoggingOutRef = useRef(false);
  const isRootLmsRole = role === 'Instructor' || role === 'Learner';

  const handleRootLmsLogout = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    try {
      await logout();
    } catch (err) {
      console.error('[WebLms] Error during logout:', err);
      isLoggingOutRef.current = false;
    }
  }, [logout]);

  const handleBackToStrideNex = useCallback(() => {
    if (isRootLmsRole) {
      void handleRootLmsLogout();
      return;
    }
    if (hasReturnedRef.current) return;
    hasReturnedRef.current = true;
    navigation.goBack();
  }, [isRootLmsRole, handleRootLmsLogout, navigation]);

  useEffect(() => {
    const prepareScript = async () => {
      try {
        const [
          storedToken,
          storedUserEmail,
          storedUserName,
          storedFullName,
          storedFirst,
          storedLast,
          storedImage,
          storedRole,
          storedOpRaw,
          storedRolesRaw,
          storedDefaultRedirect,
        ] = await Promise.all([
          AsyncStorage.getItem('token'),
          AsyncStorage.getItem('userEmail'),
          AsyncStorage.getItem('userName'),
          AsyncStorage.getItem('userFullName'),
          AsyncStorage.getItem('userFirstName'),
          AsyncStorage.getItem('userLastName'),
          AsyncStorage.getItem('userImage'),
          AsyncStorage.getItem('role'),
          AsyncStorage.getItem('operational_profile'),
          AsyncStorage.getItem('userRoles'),
          AsyncStorage.getItem('lmsDefaultRedirect'),
        ]);

        const effectiveEmail = storedUserEmail || userName || storedUserName || '';
        const effectiveFullName =
          userFullName ||
          storedFullName ||
          `${storedFirst || ''} ${storedLast || ''}`.trim();
        const effectiveImage = userImage || storedImage || '';
        const effectiveRole = role || storedRole || 'Student';
        const lowerRole = effectiveRole.toLowerCase();
        const isStudentRole = lowerRole === 'student' || lowerRole === 'learner';
        const isInstructorSubMember = lowerRole === 'instructor';
        const isSubMemberSession = isInstructorSubMember || lowerRole === 'learner';

        let opObj: Record<string, any> | null = null;
        if (storedOpRaw) {
          try {
            opObj = JSON.parse(storedOpRaw);
          } catch {}
        }

        let rolesArr: string[] = [effectiveRole];
        if (storedRolesRaw) {
          try {
            const parsedRoles = JSON.parse(storedRolesRaw);
            if (Array.isArray(parsedRoles) && parsedRoles.length > 0) {
              rolesArr = parsedRoles;
            }
          } catch {}
        }

        if (!route?.params?.url && storedDefaultRedirect) {
          const cleanPath = storedDefaultRedirect.startsWith('/lms')
            ? storedDefaultRedirect
            : `/lms${storedDefaultRedirect.startsWith('/') ? '' : '/'}${storedDefaultRedirect}`;
          const separator = cleanPath.includes('?') ? '&' : '?';
          setTargetUrl(`${SITE_URL}${cleanPath}${separator}source=mobile`);
        }

        let apiKey = '';
        let apiSecret = '';
        if (storedToken && storedToken.includes(':') && storedToken !== 'dummy-token') {
          const idx = storedToken.indexOf(':');
          apiKey = storedToken.slice(0, idx);
          apiSecret = storedToken.slice(idx + 1);
        }

        const effectiveTier =
          opObj?.tier ||
          (isInstructorSubMember ? 'instructor_member' : lowerRole === 'learner' ? 'learner_member' : isStudentRole ? 'student' : '');
        const effectiveMemberType =
          opObj?.member_type ||
          (isInstructorSubMember ? 'Instructor' : lowerRole === 'learner' ? 'Member' : '');
        const effectiveCanAccessStrideNex = isSubMemberSession
          ? Boolean(opObj?.can_access_stridenex ?? false)
          : true;

        let script = `
          (function() {
            try {
              ${apiKey ? `localStorage.setItem("apiKey", ${JSON.stringify(apiKey)});` : ''}
              ${apiSecret ? `localStorage.setItem("apiSecret", ${JSON.stringify(apiSecret)});` : ''}
              ${effectiveEmail ? `
                localStorage.setItem("userEmail", ${JSON.stringify(effectiveEmail)});
                localStorage.setItem("user", ${JSON.stringify(effectiveEmail)});
                localStorage.setItem("currentUser", ${JSON.stringify(effectiveEmail)});
              ` : ''}
              ${effectiveFullName ? `
                localStorage.setItem("fullName", ${JSON.stringify(effectiveFullName)});
                localStorage.setItem("userFullName", ${JSON.stringify(effectiveFullName)});
              ` : ''}
              ${effectiveImage ? `
                localStorage.setItem("user_image", ${JSON.stringify(effectiveImage)});
                localStorage.setItem("userImage", ${JSON.stringify(effectiveImage)});
              ` : ''}
              localStorage.setItem("role", ${JSON.stringify(isInstructorSubMember ? 'instructor' : isStudentRole ? 'student' : lowerRole)});
              localStorage.setItem("roles", ${JSON.stringify(JSON.stringify(rolesArr))});
              localStorage.setItem("isOnboarded", "1");
              localStorage.setItem("has_lms_access", "true");
              localStorage.setItem("can_access_stridenex", ${JSON.stringify(String(effectiveCanAccessStrideNex))});
              document.cookie = "can_access_stridenex=" + ${JSON.stringify(String(effectiveCanAccessStrideNex))} + "; path=/; max-age=86400";
              ${isSubMemberSession && opObj ? `
                localStorage.setItem("operational_profile", ${JSON.stringify(JSON.stringify(opObj))});
                document.cookie = "operational_profile=" + encodeURIComponent(${JSON.stringify(JSON.stringify(opObj))}) + "; path=/; max-age=86400";
              ` : ''}
              ${isInstructorSubMember ? `
                localStorage.setItem("isInstructor", "true");
                localStorage.setItem("can_switch_view", "true");
                localStorage.setItem("lms_active_view_mode", "instructor");
                localStorage.setItem("tier", ${JSON.stringify(String(effectiveTier || 'instructor_member'))});
                localStorage.setItem("member_type", ${JSON.stringify(String(effectiveMemberType || 'Instructor'))});
                localStorage.setItem("lms_saved_instructor_roles", ${JSON.stringify(JSON.stringify(rolesArr))});
                document.cookie = "isInstructor=true; path=/; max-age=86400";
                document.cookie = "can_switch_view=true; path=/; max-age=86400";
                document.cookie = "lms_active_view_mode=instructor; path=/; max-age=86400";
                document.cookie = "tier=" + ${JSON.stringify(String(effectiveTier || 'instructor_member'))} + "; path=/; max-age=86400";
                document.cookie = "member_type=" + ${JSON.stringify(String(effectiveMemberType || 'Instructor'))} + "; path=/; max-age=86400";
                document.cookie = "user_role=instructor; path=/; max-age=86400";
              ` : isStudentRole ? `
                localStorage.setItem("isInstructor", "false");
                localStorage.setItem("can_switch_view", "false");
                localStorage.setItem("lms_active_view_mode", "learner");
                localStorage.setItem("tier", ${JSON.stringify(String(effectiveTier || 'student'))});
                ${effectiveMemberType ? `localStorage.setItem("member_type", ${JSON.stringify(String(effectiveMemberType))});` : `localStorage.removeItem("member_type");`}
                ${lowerRole === 'student' ? `
                  localStorage.removeItem("is_org_owner");
                  localStorage.removeItem("operational_profile");
                  localStorage.removeItem("lms_saved_instructor_roles");
                ` : ''}
                document.cookie = "tier=" + ${JSON.stringify(String(effectiveTier || 'student'))} + "; path=/; max-age=86400";
                document.cookie = "can_switch_view=false; path=/; max-age=86400";
                document.cookie = "lms_active_view_mode=learner; path=/; max-age=86400";
                document.cookie = "isInstructor=false; path=/; max-age=86400";
                document.cookie = "user_role=student; path=/; max-age=86400";
              ` : `
                localStorage.setItem("isInstructor", "true");
                if (localStorage.getItem("tier") === "student") {
                  localStorage.removeItem("tier");
                }
                document.cookie = "user_role=" + encodeURIComponent(${JSON.stringify(lowerRole)}) + "; path=/";
              `}
              document.cookie = "has_lms_access=true; path=/";
            } catch (e) {}

            var meta = document.querySelector('meta[name="viewport"]');
            if (meta) {
              meta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
            } else {
              meta = document.createElement('meta');
              meta.name = 'viewport';
              meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
              document.head && document.head.appendChild(meta);
            }
          })();
          true;
        `;

        setInjectedScript(script);
      } catch (err) {
        console.error('Failed to prepare LMS session script', err);
      } finally {
        setIsReady(true);
      }
    };

    prepareScript();
  }, [userName, userFullName, userImage, role, route?.params?.url]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBackRef.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      if (isRootLmsRole) {
        Alert.alert(
          'Logout',
          'Do you want to log out and return to the login screen?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Logout',
              style: 'destructive',
              onPress: () => {
                void handleRootLmsLogout();
              },
            },
          ]
        );
        return true;
      }
      handleBackToStrideNex();
      return true;
    });
    return () => subscription.remove();
  }, [handleBackToStrideNex, handleRootLmsLogout, isRootLmsRole]);

  const handleShouldStartLoad = (request: { url: string }) => {
    const lower = (request.url || '').toLowerCase();
    if (
      isRootLmsRole &&
      (lower.includes('/login') ||
        lower.includes('lms_login.logout') ||
        lower.includes('app.logout'))
    ) {
      void handleRootLmsLogout();
      return false;
    }
    if (!isRootLmsRole && isStrideNexReturnUrl(request.url)) {
      handleBackToStrideNex();
      return false;
    }
    return true;
  };

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
    canGoBackRef.current = navState.canGoBack;
    const lower = (navState.url || '').toLowerCase();
    if (
      isRootLmsRole &&
      (lower.includes('/login') ||
        lower.includes('lms_login.logout') ||
        lower.includes('app.logout'))
    ) {
      void handleRootLmsLogout();
      return;
    }
    if (!isRootLmsRole && isStrideNexReturnUrl(navState.url)) {
      handleBackToStrideNex();
    }
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (payload?.type === 'LOGOUT_BACK_TO_MOBILE' || payload?.type === 'BACK_TO_MOBILE_LOGIN') {
        void handleRootLmsLogout();
        return;
      }
      if (payload?.type === 'BACK_TO_STRIDENEX') {
        handleBackToStrideNex();
        return;
      }
      if (payload?.type === 'OPEN_DELETE_ACCOUNT') {
        navigation.navigate('DeleteAccount');
        return;
      }
    } catch {
      if (event.nativeEvent.data === 'LOGOUT_BACK_TO_MOBILE' || event.nativeEvent.data === 'BACK_TO_MOBILE_LOGIN') {
        void handleRootLmsLogout();
        return;
      }
      if (event.nativeEvent.data === 'BACK_TO_STRIDENEX') {
        handleBackToStrideNex();
      }
    }
  };

  const postLoadScript = `
    (function() {
      var meta = document.querySelector('meta[name="viewport"]');
      if (meta) {
        meta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
      } else {
        meta = document.createElement('meta');
        meta.name = 'viewport';
        meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
        document.head.appendChild(meta);
      }

      if (!document.getElementById('disable-ios-zoom')) {
        var style = document.createElement('style');
        style.id = 'disable-ios-zoom';
        style.type = 'text/css';
        style.innerHTML = 'input, select, textarea { font-size: 16px !important; }';
        document.head.appendChild(style);
      }

      if (${isRootLmsRole ? 'true' : 'false'} && document.body && !document.getElementById('sn-mobile-account-footer')) {
        var accFooter = document.createElement('div');
        accFooter.id = 'sn-mobile-account-footer';
        accFooter.style.cssText = 'padding: 18px 16px 28px; text-align: center; font-size: 12px; color: #94a3b8;';
        var accLink = document.createElement('button');
        accLink.type = 'button';
        accLink.textContent = 'Account & Privacy · Request Account Deletion';
        accLink.style.cssText = 'background: transparent; border: none; color: #94a3b8; font-size: 12px; text-decoration: underline; cursor: pointer; padding: 4px 8px;';
        accLink.onclick = function() {
          if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'OPEN_DELETE_ACCOUNT' }));
          }
        };
        accFooter.appendChild(accLink);
        document.body.appendChild(accFooter);
      }
    })();
    true;
  `;

  if (!isReady) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.accent.DEFAULT} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <WebView
        ref={webViewRef}
        source={{ uri: targetUrl }}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onNavigationStateChange={handleNavigationStateChange}
        onMessage={handleMessage}
        injectedJavaScriptBeforeContentLoaded={injectedScript}
        injectedJavaScript={postLoadScript}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
        scalesPageToFit={false}
        showsHorizontalScrollIndicator={false}
        setBuiltInZoomControls={false}
        bounces={false}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={colors.accent.DEFAULT} />
          </View>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loaderContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
});

export default WebLmsScreen;

