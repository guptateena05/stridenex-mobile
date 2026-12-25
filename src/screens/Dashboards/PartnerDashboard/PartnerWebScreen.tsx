import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  BackHandler,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dirs, FileSystem } from 'react-native-file-access';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { SITE_URL } from '@/config/env';

const BASE_PARTNER_URL = `${SITE_URL}/partner?source=mobile&from=mobile`;

interface DownloadFilePayload {
  filename?: string;
  mimeType?: string;
  data?: string;
  encoding?: 'utf8' | 'base64';
  url?: string;
}

export const PartnerWebScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { logout, userName, userFullName } = useAuth();

  const [injectedScript, setInjectedScript] = useState('');
  const [partnerUrl, setPartnerUrl] = useState(BASE_PARTNER_URL);
  const [isReady, setIsReady] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [csvPreview, setCsvPreview] = useState<{ filename: string; rows: string[][] } | null>(null);

  const webViewRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  const currentUrlRef = useRef(BASE_PARTNER_URL);
  const isLoggingOutRef = useRef(false);

  const handleLogoutBackToMobile = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    try {
      await logout();
    } catch (err) {
      console.error('[PartnerWeb] Error during partner logout:', err);
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  }, [logout]);

  const handleReturnToPartnerPortal = useCallback(() => {
    const targetUrl = partnerUrl || BASE_PARTNER_URL;
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(
        `window.location.href = ${JSON.stringify(targetUrl)}; true;`
      );
    }
  }, [partnerUrl]);

  const handleNativeDownloadFile = useCallback(async (payload: DownloadFilePayload) => {
    try {
      const rawName = (payload.filename || '').trim();
      const defaultExt = payload.mimeType?.includes('csv') ? 'stridenex-export.csv' : 'stridenex-file.png';
      const safeName = (rawName || defaultExt).replace(/[^A-Za-z0-9._-]/g, '_') || defaultExt;
      const localPath = `${Dirs.CacheDir}/${Date.now()}_${safeName}`;

      if (typeof payload.data === 'string' && payload.data.length > 0) {
        if (payload.data.startsWith('data:')) {
          const commaIdx = payload.data.indexOf(',');
          const b64 = commaIdx !== -1 ? payload.data.slice(commaIdx + 1) : payload.data;
          await FileSystem.writeFile(localPath, b64, 'base64');
        } else if (payload.encoding === 'base64') {
          await FileSystem.writeFile(localPath, payload.data, 'base64');
        } else {
          await FileSystem.writeFile(localPath, payload.data, 'utf8');
        }
      } else if (payload.url) {
        const trimmedUrl = payload.url.trim();
        if (trimmedUrl.startsWith('data:')) {
          const commaIdx = trimmedUrl.indexOf(',');
          const b64 = commaIdx !== -1 ? trimmedUrl.slice(commaIdx + 1) : trimmedUrl;
          await FileSystem.writeFile(localPath, b64, 'base64');
        } else {
          const resolvedUrl = trimmedUrl.startsWith('/')
            ? `${SITE_URL.replace(/\/$/, '')}${trimmedUrl}`
            : trimmedUrl;
          const storedToken = await AsyncStorage.getItem('token');
          const authHeader =
            storedToken && storedToken.includes(':') && storedToken !== 'dummy-token'
              ? `token ${storedToken}`
              : undefined;
          const res = await FileSystem.fetch(resolvedUrl, {
            method: 'GET',
            headers: authHeader ? { Authorization: authHeader } : undefined,
            path: localPath,
          });
          if (!res.ok) {
            throw new Error(`Download failed (${res.status})`);
          }
        }
      } else {
        throw new Error('No file content or URL was provided.');
      }

      if (Platform.OS === 'android') {
        try {
          await FileSystem.cpExternal(localPath, safeName, 'downloads');
          const isCsv =
            safeName.toLowerCase().endsWith('.csv') ||
            Boolean(payload.mimeType && payload.mimeType.toLowerCase().includes('csv'));
          if (isCsv) {
            Alert.alert(
              'Downloaded',
              `Saved ${safeName} to Downloads.\n\nTo open from the Files app, a spreadsheet/CSV viewer (e.g. Google Sheets or Excel) is required, or you can preview it here.`,
              [
                { text: 'OK', style: 'cancel' },
                {
                  text: 'Preview CSV',
                  onPress: async () => {
                    try {
                      const rawCsv = await FileSystem.readFile(localPath, 'utf8');
                      const cleanText = rawCsv.replace(/^\uFEFF/, '');
                      const parsedRows = parseCsvRows(cleanText);
                      setCsvPreview({ filename: safeName, rows: parsedRows });
                    } catch {
                      Alert.alert('Preview Unavailable', 'Could not read CSV file for preview.');
                    }
                  },
                },
              ]
            );
          } else {
            Alert.alert('Downloaded', `Saved ${safeName} to Downloads.`);
          }
          return;
        } catch {
          // Fall back to Share sheet if Downloads copy is unavailable
        }
      }

      if (Platform.OS === 'ios') {
        await Share.share({
          title: safeName,
          url: `file://${localPath}`,
        });
      } else if (typeof payload.data === 'string' && payload.encoding !== 'base64') {
        await Share.share({
          title: safeName,
          message: payload.data,
        });
      } else {
        await Share.share({
          title: safeName,
          url: `file://${localPath}`,
        });
      }
    } catch (err) {
      console.error('[PartnerWeb] File download failed:', err);
      Alert.alert(
        'Download Failed',
        err instanceof Error ? err.message : 'Unable to save or share file.'
      );
    }
  }, []);

  useEffect(() => {
    const prepareSession = async () => {
      try {
        const [
          storedToken,
          storedUserEmail,
          storedUserName,
          storedFullName,
          storedFirst,
          storedLast,
        ] = await Promise.all([
          AsyncStorage.getItem('token'),
          AsyncStorage.getItem('userEmail'),
          AsyncStorage.getItem('userName'),
          AsyncStorage.getItem('userFullName'),
          AsyncStorage.getItem('userFirstName'),
          AsyncStorage.getItem('userLastName'),
        ]);

        const effectiveEmail = storedUserEmail || userName || storedUserName || '';
        const effectiveFullName =
          userFullName ||
          storedFullName ||
          `${storedFirst || ''} ${storedLast || ''}`.trim();

        let apiKey = '';
        let apiSecret = '';
        if (storedToken && storedToken.includes(':') && storedToken !== 'dummy-token') {
          const idx = storedToken.indexOf(':');
          apiKey = storedToken.slice(0, idx);
          apiSecret = storedToken.slice(idx + 1);
        }

        let fullUrl = BASE_PARTNER_URL;
        if (apiKey && apiSecret) {
          fullUrl += `&apiKey=${encodeURIComponent(apiKey)}&apiSecret=${encodeURIComponent(apiSecret)}`;
          if (effectiveEmail) {
            fullUrl += `&user=${encodeURIComponent(effectiveEmail)}`;
          }
          if (effectiveFullName) {
            fullUrl += `&fullName=${encodeURIComponent(effectiveFullName)}`;
          }
        }
        setPartnerUrl(fullUrl);

        const script = `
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
              localStorage.setItem("role", "partner");
              localStorage.setItem("roles", JSON.stringify(["Partner", "Instructor", "Course Creator"]));
              localStorage.setItem("isOnboarded", "1");
              localStorage.setItem("has_lms_access", "true");
              localStorage.setItem("isInstructor", "true");
              localStorage.setItem("can_access_stridenex", "true");
              sessionStorage.setItem("is_mobile_view", "true");
              document.cookie = "user_role=partner; path=/; max-age=86400";
              document.cookie = "has_lms_access=true; path=/; max-age=86400";
              document.cookie = "can_access_stridenex=true; path=/; max-age=86400";
            } catch (e) {}

            // Ensure API requests made from embedded pages (including raw axios/fetch) carry the Frappe token header
            try {
              var _apiKey = ${JSON.stringify(apiKey)};
              var _apiSecret = ${JSON.stringify(apiSecret)};
              if (_apiKey && _apiSecret) {
                var _authHeader = "token " + _apiKey + ":" + _apiSecret;
                var shouldAttachAuth = function(reqUrl) {
                  if (!reqUrl || typeof reqUrl !== "string") return false;
                  var lower = reqUrl.toLowerCase();
                  if (lower.indexOf("/api/method/") === -1 && lower.indexOf("method/") === -1) return false;
                  if (
                    lower.indexOf("app.login") !== -1 ||
                    lower.indexOf("signup") !== -1 ||
                    lower.indexOf("forgot_password") !== -1 ||
                    lower.indexOf("send_email_otp") !== -1 ||
                    lower.indexOf("send_mobile_otp") !== -1
                  ) {
                    return false;
                  }
                  return true;
                };

                if (typeof window.fetch === "function" && !window.__stridenexFetchPatched) {
                  window.__stridenexFetchPatched = true;
                  var origFetch = window.fetch.bind(window);
                  window.fetch = function(input, init) {
                    try {
                      var reqUrl = typeof input === "string" ? input : (input && input.url) || "";
                      if (shouldAttachAuth(reqUrl)) {
                        var nextInit = init ? Object.assign({}, init) : {};
                        var headers = new Headers(
                          nextInit.headers || (typeof input !== "string" && input && input.headers) || undefined
                        );
                        if (!headers.has("Authorization") && !headers.has("authorization")) {
                          headers.set("Authorization", _authHeader);
                        }
                        nextInit.headers = headers;
                        return origFetch(input, nextInit);
                      }
                    } catch (err) {}
                    return origFetch(input, init);
                  };
                }

                if (typeof window.XMLHttpRequest !== "undefined" && !window.__stridenexXhrPatched) {
                  window.__stridenexXhrPatched = true;
                  var origOpen = XMLHttpRequest.prototype.open;
                  var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
                  var origSend = XMLHttpRequest.prototype.send;

                  XMLHttpRequest.prototype.open = function(method, url) {
                    this.__stridenexUrl = url ? String(url) : "";
                    this.__hasAuthHeader = false;
                    return origOpen.apply(this, arguments);
                  };

                  XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
                    if (name && String(name).toLowerCase() === "authorization") {
                      this.__hasAuthHeader = true;
                    }
                    return origSetHeader.apply(this, arguments);
                  };

                  XMLHttpRequest.prototype.send = function() {
                    try {
                      if (!this.__hasAuthHeader && shouldAttachAuth(this.__stridenexUrl)) {
                        origSetHeader.call(this, "Authorization", _authHeader);
                      }
                    } catch (err) {}
                    return origSend.apply(this, arguments);
                  };
                }
              }
            } catch (e) {}

            // Bridge blob:/data:/<a download> downloads to ReactNativeWebView (handles both deployed and updated web builds)
            try {
              if (!window.__stridenexDownloadPatched) {
                window.__stridenexDownloadPatched = true;
                var blobRegistry = (window.__stridenexBlobRegistry = window.__stridenexBlobRegistry || {});

                var postBlobDownload = function(blob, filename) {
                  if (!blob || !window.ReactNativeWebView || typeof window.ReactNativeWebView.postMessage !== "function") {
                    return;
                  }
                  var reader = new FileReader();
                  reader.onloadend = function() {
                    try {
                      var res = typeof reader.result === "string" ? reader.result : "";
                      var commaIdx = res.indexOf(",");
                      var base64Data = commaIdx !== -1 ? res.slice(commaIdx + 1) : res;
                      window.ReactNativeWebView.postMessage(
                        JSON.stringify({
                          type: "DOWNLOAD_FILE",
                          filename: filename || (blob.type && blob.type.indexOf("csv") !== -1 ? "payout-statements.csv" : "referral-card.png"),
                          mimeType: blob.type || "application/octet-stream",
                          data: base64Data,
                          encoding: "base64",
                        })
                      );
                    } catch (err) {}
                  };
                  reader.readAsDataURL(blob);
                };

                if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
                  var origCreateObjectURL = URL.createObjectURL.bind(URL);
                  URL.createObjectURL = function(obj) {
                    var objectUrl = origCreateObjectURL(obj);
                    try {
                      if (obj && typeof obj.size === "number" && typeof obj.slice === "function") {
                        blobRegistry[objectUrl] = obj;
                      }
                    } catch (err) {}
                    return objectUrl;
                  };

                  if (typeof URL.revokeObjectURL === "function") {
                    var origRevokeObjectURL = URL.revokeObjectURL.bind(URL);
                    URL.revokeObjectURL = function(objectUrl) {
                      setTimeout(function() {
                        try {
                          delete blobRegistry[objectUrl];
                        } catch (err) {}
                        try {
                          origRevokeObjectURL(objectUrl);
                        } catch (err) {}
                      }, 10000);
                    };
                  }
                }

                var interceptAnchorDownload = function(anchorEl) {
                  if (!anchorEl) return false;
                  var rawHref = (anchorEl.getAttribute && anchorEl.getAttribute("href")) || anchorEl.href || "";
                  var hasDownloadAttr = Boolean(
                    (anchorEl.hasAttribute && anchorEl.hasAttribute("download")) || anchorEl.download
                  );
                  if (!rawHref) return false;

                  var downloadName =
                    (anchorEl.getAttribute && anchorEl.getAttribute("download")) || anchorEl.download || "";

                  if (rawHref.indexOf("blob:") === 0) {
                    var cachedBlob = blobRegistry[rawHref];
                    if (cachedBlob) {
                      postBlobDownload(cachedBlob, downloadName);
                      return true;
                    }
                    try {
                      fetch(rawHref)
                        .then(function(r) { return r.blob(); })
                        .then(function(b) { postBlobDownload(b, downloadName); })
                        .catch(function() {});
                      return true;
                    } catch (err) {}
                  } else if (rawHref.indexOf("data:") === 0) {
                    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
                      window.ReactNativeWebView.postMessage(
                        JSON.stringify({
                          type: "DOWNLOAD_FILE",
                          filename: downloadName || "stridenex-file.png",
                          data: rawHref,
                        })
                      );
                      return true;
                    }
                  } else if (hasDownloadAttr) {
                    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
                      window.ReactNativeWebView.postMessage(
                        JSON.stringify({
                          type: "DOWNLOAD_FILE",
                          filename: downloadName || "download",
                          url: rawHref,
                        })
                      );
                      return true;
                    }
                  }
                  return false;
                };

                if (typeof HTMLAnchorElement !== "undefined" && HTMLAnchorElement.prototype && HTMLAnchorElement.prototype.click) {
                  var origAnchorClick = HTMLAnchorElement.prototype.click;
                  HTMLAnchorElement.prototype.click = function() {
                    try {
                      if (interceptAnchorDownload(this)) {
                        return;
                      }
                    } catch (err) {}
                    return origAnchorClick.apply(this, arguments);
                  };
                }

                if (document && document.addEventListener) {
                  document.addEventListener(
                    "click",
                    function(e) {
                      try {
                        var target = e.target;
                        while (target && target.tagName !== "A") {
                          target = target.parentElement;
                        }
                        if (target && interceptAnchorDownload(target)) {
                          e.preventDefault();
                        }
                      } catch (err) {}
                    },
                    true
                  );
                }
              }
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

            if (!document.getElementById('disable-ios-zoom')) {
              var style = document.createElement('style');
              style.id = 'disable-ios-zoom';
              style.type = 'text/css';
              style.innerHTML = 'input, select, textarea { font-size: 16px !important; }';
              document.head && document.head.appendChild(style);
            }

            if (!document.getElementById('partner-mobile-theme-fix')) {
              var themeStyle = document.createElement('style');
              themeStyle.id = 'partner-mobile-theme-fix';
              themeStyle.type = 'text/css';
              themeStyle.innerHTML = \`
                html, body, .min-h-screen {
                  background: #ffffff !important;
                  background-color: #ffffff !important;
                }
                .fixed.inset-0.z-0,
                div[class*="radial-gradient"],
                div[class*="blur-3xl"] {
                  display: none !important;
                  opacity: 0 !important;
                  visibility: hidden !important;
                }
                main > div:first-child {
                  background-color: #ffffff !important;
                }
                main h1, h1 {
                  color: #0f172a !important;
                  font-weight: 800 !important;
                }
                main p, h1 + p {
                  color: #334155 !important;
                  font-weight: 500 !important;
                }
                header > div:first-child {
                  padding-left: 12px !important;
                  padding-right: 12px !important;
                  gap: 12px !important;
                  justify-content: space-between !important;
                }
                header img {
                  max-width: 105px !important;
                  width: 105px !important;
                  height: auto !important;
                  object-fit: contain !important;
                }
                div:has(> svg.lucide-mail) + div,
                div:has(> svg.lucide-mail) + div p {
                  min-width: 0 !important;
                  word-break: break-all !important;
                  overflow-wrap: anywhere !important;
                }
              \`;
              (document.head || document.documentElement).appendChild(themeStyle);
            }
          })();
          true;
        `;

        setInjectedScript(script);
      } catch (err) {
        console.error('[PartnerWeb] Error preparing partner session:', err);
      } finally {
        setIsReady(true);
      }
    };

    prepareSession();
  }, [userName, userFullName]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBackRef.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      if (currentUrlRef.current.toLowerCase().includes('/lms')) {
        handleReturnToPartnerPortal();
        return true;
      }
      Alert.alert(
        'Return to Mobile Login',
        'Do you want to log out from Partner Portal and return to the login screen?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Logout & Return',
            style: 'destructive',
            onPress: () => handleLogoutBackToMobile(),
          },
        ]
      );
      return true;
    });
    return () => subscription.remove();
  }, [handleLogoutBackToMobile, handleReturnToPartnerPortal]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data?.type === 'BACK_TO_MOBILE_LOGIN' || data?.type === 'LOGOUT_BACK_TO_MOBILE') {
        handleLogoutBackToMobile();
        return;
      }
      if (data?.type === 'BACK_TO_STRIDENEX') {
        handleReturnToPartnerPortal();
        return;
      }
      if (data?.type === 'DOWNLOAD_FILE') {
        void handleNativeDownloadFile(data as DownloadFilePayload);
        return;
      }
      if (data?.type === 'OPEN_DELETE_ACCOUNT') {
        navigation.navigate('DeleteAccount');
        return;
      }
    } catch {
      if (event.nativeEvent.data === 'BACK_TO_MOBILE_LOGIN' || event.nativeEvent.data === 'LOGOUT_BACK_TO_MOBILE') {
        handleLogoutBackToMobile();
        return;
      }
      if (event.nativeEvent.data === 'BACK_TO_STRIDENEX') {
        handleReturnToPartnerPortal();
        return;
      }
    }
  };

  const handleNavigationStateChange = (navState: WebViewNavigation) => {
    canGoBackRef.current = navState.canGoBack;
    currentUrlRef.current = navState.url || '';
    const url = navState.url.toLowerCase();
    if (url.includes('/login') || url.includes('method/stridenex_app.api_stridenex_app.app.logout')) {
      handleLogoutBackToMobile();
    }
  };

  const handleShouldStartLoad = (request: { url: string }) => {
    const url = request.url.toLowerCase();
    if (url.includes('/login') || url.includes('method/stridenex_app.api_stridenex_app.app.logout')) {
      handleLogoutBackToMobile();
      return false;
    }
    return true;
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
        document.head && document.head.appendChild(meta);
      }

      if (!document.getElementById('disable-ios-zoom')) {
        var style = document.createElement('style');
        style.id = 'disable-ios-zoom';
        style.type = 'text/css';
        style.innerHTML = 'input, select, textarea { font-size: 16px !important; }';
        document.head && document.head.appendChild(style);
      }

      if (!document.getElementById('partner-mobile-theme-fix')) {
        var themeStyle = document.createElement('style');
        themeStyle.id = 'partner-mobile-theme-fix';
        themeStyle.type = 'text/css';
        themeStyle.innerHTML = \`
          html, body, .min-h-screen {
            background: #ffffff !important;
            background-color: #ffffff !important;
          }
          .fixed.inset-0.z-0,
          div[class*="radial-gradient"],
          div[class*="blur-3xl"] {
            display: none !important;
            opacity: 0 !important;
            visibility: hidden !important;
          }
          main > div:first-child {
            background-color: #ffffff !important;
          }
          main h1, h1 {
            color: #0f172a !important;
            font-weight: 800 !important;
          }
          main p, h1 + p {
            color: #334155 !important;
            font-weight: 500 !important;
          }
          header > div:first-child {
            padding-left: 12px !important;
            padding-right: 12px !important;
            gap: 12px !important;
            justify-content: space-between !important;
          }
          header img {
            max-width: 105px !important;
            width: 105px !important;
            height: auto !important;
            object-fit: contain !important;
          }
          div:has(> svg.lucide-mail) + div,
          div:has(> svg.lucide-mail) + div p {
            min-width: 0 !important;
            word-break: break-all !important;
            overflow-wrap: anywhere !important;
          }
        \`;
        (document.head || document.documentElement).appendChild(themeStyle);
      }

      if (document.body && !document.getElementById('sn-mobile-account-footer')) {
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

  if (!isReady || isLoggingOut) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.accent.DEFAULT} />
          {isLoggingOut && (
            <Text style={styles.logoutText}>Signing out...</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <WebView
        ref={webViewRef}
        source={{ uri: partnerUrl }}
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onMessage={handleMessage}
        onFileDownload={({ nativeEvent }) => {
          if (nativeEvent?.downloadUrl) {
            void handleNativeDownloadFile({ url: nativeEvent.downloadUrl });
          }
        }}
        injectedJavaScriptBeforeContentLoaded={injectedScript}
        injectedJavaScript={postLoadScript}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        cacheEnabled={false}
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

      <Modal
        visible={Boolean(csvPreview)}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setCsvPreview(null)}
      >
        <SafeAreaView style={styles.csvModalContainer} edges={['top', 'bottom']}>
          <View style={styles.csvModalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.csvModalTitle} numberOfLines={1}>
                {csvPreview?.filename || 'CSV Preview'}
              </Text>
              <Text style={styles.csvModalSubtitle}>
                Saved in Android Downloads ({Math.max((csvPreview?.rows.length || 1) - 1, 0)} rows)
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setCsvPreview(null)}
              style={styles.csvModalCloseBtn}
            >
              <Text style={styles.csvModalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View style={styles.csvTable}>
                {(csvPreview?.rows || []).map((row, rowIdx) => (
                  <View
                    key={`r-${rowIdx}`}
                    style={[
                      styles.csvRow,
                      rowIdx === 0 ? styles.csvHeaderRow : rowIdx % 2 === 1 ? styles.csvOddRow : styles.csvEvenRow,
                    ]}
                  >
                    {row.map((cell, colIdx) => (
                      <View key={`c-${rowIdx}-${colIdx}`} style={styles.csvCell}>
                        <Text
                          style={rowIdx === 0 ? styles.csvHeaderText : styles.csvCellText}
                          numberOfLines={2}
                        >
                          {cell || '—'}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loaderContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    gap: 12,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  csvModalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  csvModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12,
  },
  csvModalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  csvModalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  csvModalCloseBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0f172a',
    borderRadius: 8,
  },
  csvModalCloseText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  csvTable: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  csvRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  csvHeaderRow: {
    backgroundColor: '#e2e8f0',
  },
  csvOddRow: {
    backgroundColor: '#ffffff',
  },
  csvEvenRow: {
    backgroundColor: '#f8fafc',
  },
  csvCell: {
    width: 140,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRightWidth: 1,
    borderRightColor: '#e2e8f0',
    justifyContent: 'center',
  },
  csvHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  csvCellText: {
    fontSize: 12,
    color: '#334155',
  },
});

export default PartnerWebScreen;
