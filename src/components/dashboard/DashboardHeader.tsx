import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  FlatList,
  ActivityIndicator,
  Pressable,
  Dimensions,
  RefreshControl,
  Linking,
  AppState,
} from 'react-native';
import {
  LogOut,
  Bell,
  BellRing,
  Menu,
  ChevronLeft,
  X,
  Info,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Check,
  CheckCheck,
  Search
} from 'lucide-react-native';
import { VentureGlobalSearch } from '@/components/venturelab/shared/VentureGlobalSearch';
import { useNavigation, DrawerActions } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import Logo from '@/assets/images/Logo.png';
import { useAuth } from '@/context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type Notification,
  type NotificationScope,
} from '@/api/notification.services';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const POPOVER_WIDTH = Math.min(SCREEN_WIDTH - 24, 390);

const isHtmlContent = (content?: string | null): boolean => {
  if (!content) return false;
  return /<[a-z][\s\S]*>/i.test(content);
};

const preprocessHtml = (rawHtml: string): string => {
  if (!rawHtml) return "";
  let processed = rawHtml;

  // Basic sanitization: strip <script> tags and inline on* handlers
  processed = processed.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  processed = processed.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // Replace relative image URLs with absolute URLs
  processed = processed.replace(
    /(<img[^>]+src=["'])([^"']+)(["'][^>]*>)/gi,
    (match, p1, url, p3) => {
      if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
        return match;
      }
      const cleanPath = url.startsWith('/') ? url : `/${url}`;
      return `${p1}https://devstridenex.quantcloud.in${cleanPath}${p3}`;
    }
  );

  // Replace background-image: url(...)
  processed = processed.replace(
    /url\(["']?([^"')]+)["']?\)/gi,
    (match, url) => {
      if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
        return match;
      }
      const cleanPath = url.startsWith('/') ? url : `/${url}`;
      return `url("https://devstridenex.quantcloud.in${cleanPath}")`;
    }
  );

  // Replace relative anchor links with absolute URLs
  processed = processed.replace(
    /(<a[^>]+href=["'])([^"']+)(["'][^>]*>)/gi,
    (match, p1, url, p3) => {
      if (
        url.startsWith('http://') ||
        url.startsWith('https://') ||
        url.startsWith('mailto:') ||
        url.startsWith('tel:') ||
        url.startsWith('#') ||
        url.startsWith('javascript:')
      ) {
        return match;
      }
      const cleanPath = url.startsWith('/') ? url : `/${url}`;
      return `${p1}https://devstridenex.quantcloud.in${cleanPath}${p3}`;
    }
  );

  return processed;
};

const NotificationHtmlView = ({
  html,
  onLinkPress
}: {
  html: string;
  onLinkPress?: (url: string) => void;
}) => {
  const [webViewHeight, setWebViewHeight] = useState(56);

  const wrappedHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <style>
          * {
            box-sizing: border-box;
          }
          html, body {
            margin: 0;
            padding: 0;
            background-color: transparent;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            font-size: 13px;
            line-height: 19px;
            -webkit-text-size-adjust: 100%;
          }
          body {
            padding: 4px 2px;
          }
          p {
            margin: 0 0 6px 0;
            color: #1e293b;
            font-size: 13px;
            line-height: 19px;
          }
          strong, b {
            color: #0f0fbd;
            font-weight: 600;
          }
          table {
            width: 100% !important;
            max-width: 100% !important;
            border-collapse: collapse;
          }
          td, th {
            max-width: 100% !important;
            word-break: break-word;
          }
          img {
            max-width: 100% !important;
            height: auto !important;
            display: block;
            margin: 0 auto;
          }
          a {
            color: #0f0fbd;
            text-decoration: none;
          }
          .btn, button, a[style*="background"] {
            display: inline-block;
            cursor: pointer;
          }
        </style>
      </head>
      <body>
        <div id="html-root">${preprocessHtml(html)}</div>
        <script>
          function reportHeight() {
            var root = document.getElementById('html-root');
            var h = root ? Math.max(root.scrollHeight, root.offsetHeight) : document.body.scrollHeight;
            if (h > 0) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'HEIGHT', height: h }));
            }
          }
          window.addEventListener('load', reportHeight);
          document.addEventListener('DOMContentLoaded', reportHeight);
          setTimeout(reportHeight, 150);
          setTimeout(reportHeight, 500);
          setTimeout(reportHeight, 1200);
          setTimeout(reportHeight, 2500);

          // Handle link clicks cleanly via postMessage to prevent WKWebView auto-redirect
          document.addEventListener('click', function(e) {
            var el = e.target;
            while (el && el !== document.body) {
              if (el.tagName && el.tagName.toLowerCase() === 'a' && el.href) {
                e.preventDefault();
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'LINK_PRESS', url: el.href }));
                return;
              }
              el = el.parentElement;
            }
          }, true);
        </script>
      </body>
    </html>
  `;

  return (
    <View style={[styles.htmlViewContainer, { height: webViewHeight }]}>
      <WebView
        originWhitelist={['*']}
        source={{
          html: wrappedHtml,
        }}
        style={{
          width: '100%',
          height: webViewHeight,
          backgroundColor: 'transparent'
        }}
        scrollEnabled={false}
        nestedScrollEnabled={false}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data?.type === 'HEIGHT' && typeof data.height === 'number') {
              const newH = Math.max(28, Math.ceil(data.height) + 8);
              setWebViewHeight(newH);
            } else if (data?.type === 'LINK_PRESS' && typeof data.url === 'string') {
              if (onLinkPress) {
                onLinkPress(data.url);
              } else {
                const url = data.url;
                if (url && !url.startsWith('javascript:')) {
                  Linking.openURL(url).catch((err) => {
                    console.error('Error opening notification link:', err);
                  });
                }
              }
            }
          } catch (e) {
            // ignore
          }
        }}
        onShouldStartLoadWithRequest={(request) => {
          // Allow about:blank, data URLs, and initial loads
          if (
            !request.url ||
            request.url === 'about:blank' ||
            request.url.startsWith('about:') ||
            request.url.startsWith('data:')
          ) {
            return true;
          }

          // If user explicitly clicked a link inside the WebView
          if (request.navigationType === 'click') {
            if (onLinkPress) {
              onLinkPress(request.url);
            } else if (!request.url.startsWith('javascript:')) {
              Linking.openURL(request.url).catch((err) => {
                console.error('Error opening notification link:', err);
              });
            }
            return false;
          }

          // Allow non-click requests (initial render, subresources)
          return true;
        }}
      />
    </View>
  );
};

const computeUserInitials = (rawName?: string | null): string => {
  const clean = (rawName || '')
    .trim()
    .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
    .replace(/[._-]+/g, ' ');
  if (!clean) return 'U';
  const letters = clean
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return letters || 'U';
};

export const DashboardHeader = ({
  title,
  showMenu = true
}: {
  title?: string;
  showMenu?: boolean;
}) => {
  const { logout, role, isAuthenticated, userFullName, userName } = useAuth();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const scope: NotificationScope =
    role === 'Entrepreneur' || title === 'VentureLab' ? 'venturelab' : 'main';

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const unreadOnly: 0 | 1 = 0;
  const [unreadCount, setUnreadCount] = useState(0);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const scopeRef = useRef<NotificationScope>(scope);
  const pageRef = useRef<number>(1);
  const totalRef = useRef<number>(0);
  const loadingMoreRef = useRef<boolean>(false);
  const notificationsRef = useRef<Notification[]>([]);
  const unreadOnlyRef = useRef<0 | 1>(0);
  const showNotificationsRef = useRef<boolean>(false);

  scopeRef.current = scope;
  pageRef.current = page;
  totalRef.current = total;
  notificationsRef.current = notifications;
  unreadOnlyRef.current = unreadOnly;
  showNotificationsRef.current = showNotifications;

  const cleanNotificationMessage = (content?: string | null) => {
    if (!content) return "";
    let clean = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    clean = clean.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    clean = clean.replace(/<img[^>]*>/gi, '');
    clean = clean.replace(/<[^>]*>/g, ' ');
    clean = clean.replace(/&nbsp;/g, ' ');
    clean = clean.replace(/&amp;/g, '&');
    clean = clean.replace(/&quot;/g, '"');
    clean = clean.replace(/&#39;/g, "'");
    clean = clean.replace(/&lt;/g, '<');
    clean = clean.replace(/&gt;/g, '>');
    clean = clean.replace(/\s+/g, ' ').trim();
    return clean;
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return 'Recently';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Recently';
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  const getNotificationIcon = (subject?: string) => {
    const s = subject?.toLowerCase() || '';
    if (s.includes('event')) {
      return <CheckCircle2 size={16} color="#3B82F6" />;
    } else if (s.includes('warning') || s.includes('alert')) {
      return <AlertTriangle size={16} color="#F59E0B" />;
    } else if (s.includes('error') || s.includes('failed')) {
      return <XCircle size={16} color="#EF4444" />;
    } else if (s.includes('success') || s.includes('completed')) {
      return <CheckCircle2 size={16} color="#10B981" />;
    }
    return <Info size={16} color="#3B82F6" />;
  };

  // Bell badge polling (?page=1&limit=1 -> read message.unread_count)
  const fetchNotificationCount = useCallback(async () => {
    if (!isAuthenticated) return;
    const reqScope = scope;
    try {
      const response = await getNotifications({
        scope: reqScope,
        page: 1,
        limit: 1,
        unreadOnly: 0,
      });
      if (scopeRef.current !== reqScope) return;
      const msg = response?.message;
      const count =
        msg?.unread_count ??
        msg?.pagination?.unread_count ??
        0;
      setUnreadCount(count);
    } catch (error) {
      console.warn(`[${reqScope}] Failed to fetch notification count:`, error);
    }
  }, [isAuthenticated, scope]);

  // Open Bell / Initial Page 1 load (?page=1&limit=20)
  const fetchNotifications = useCallback(
    async (isPullRefresh = false, filterUnread?: 0 | 1) => {
      if (!isAuthenticated) return;
      const reqScope = scope;
      const targetUnread = filterUnread !== undefined ? filterUnread : unreadOnlyRef.current;

      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const response = await getNotifications({
          scope: reqScope,
          page: 1,
          limit: 20,
          unreadOnly: targetUnread,
        });
        if (scopeRef.current !== reqScope) return;

        const msg = response?.message;
        const notificationsData = msg?.data || [];
        const nextTotal =
          msg?.total ??
          msg?.pagination?.total ??
          notificationsData.length;
        const nextUnread =
          msg?.unread_count ??
          msg?.pagination?.unread_count ??
          notificationsData.filter((n) => n.read === 0).length;

        setNotifications(notificationsData);
        setPage(1);
        setTotal(nextTotal);
        setUnreadCount(nextUnread);
      } catch (error) {
        console.warn(`[${reqScope}] Failed to fetch notifications:`, error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, scope]
  );

  // Infinite scroll / Load More (Page > 1)
  const handleLoadMore = useCallback(async () => {
    if (!isAuthenticated || loading || refreshing || loadingMoreRef.current) return;
    if (notificationsRef.current.length >= totalRef.current) return;

    const reqScope = scope;
    const targetUnread = unreadOnlyRef.current;
    const nextPage = pageRef.current + 1;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const response = await getNotifications({
        scope: reqScope,
        page: nextPage,
        limit: 20,
        unreadOnly: targetUnread,
      });
      if (scopeRef.current !== reqScope) return;

      const msg = response?.message;
      const nextRows = msg?.data || [];
      const nextTotal =
        msg?.total ??
        msg?.pagination?.total ??
        totalRef.current;

      if (nextRows.length === 0) {
        // Backend has no further items; cap total at current list length to hide Load More
        setTotal(notificationsRef.current.length);
      } else {
        setNotifications((prev) => {
          const seen = new Set(prev.map((n) => n.name));
          const uniqueNew = nextRows.filter((n) => !seen.has(n.name));
          return [...prev, ...uniqueNew];
        });
        setPage(nextPage);
        setTotal(nextTotal);
      }

      const nextUnread = msg?.unread_count ?? msg?.pagination?.unread_count;
      if (typeof nextUnread === 'number') {
        setUnreadCount(nextUnread);
      }
    } catch (error) {
      console.warn(`[${reqScope}] Failed to load more notifications:`, error);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [isAuthenticated, scope, loading, refreshing]);

  // Reset isolated bell state if scope changes on the same header instance
  useEffect(() => {
    setNotifications([]);
    setPage(1);
    setTotal(0);
    setUnreadCount(0);
    if (isAuthenticated) {
      fetchNotificationCount();
    }
  }, [scope, isAuthenticated, fetchNotificationCount]);

  // Fetch page 1 whenever popover opens
  useEffect(() => {
    if (showNotifications && isAuthenticated) {
      fetchNotifications(false, unreadOnlyRef.current);
    }
  }, [showNotifications, isAuthenticated, fetchNotifications]);

  // Periodic polling every 30s + App foreground refresh on mobile
  useEffect(() => {
    if (!isAuthenticated) return;

    const refreshActiveScope = () => {
      if (showNotificationsRef.current) {
        if (pageRef.current === 1) {
          fetchNotifications(false, unreadOnlyRef.current);
        } else {
          fetchNotificationCount();
        }
      } else {
        fetchNotificationCount();
      }
    };

    const interval = setInterval(refreshActiveScope, 30000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshActiveScope();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [isAuthenticated, fetchNotifications, fetchNotificationCount]);

  const toggleNotifications = () => {
    setShowNotifications((prev) => !prev);
  };

  const handleMarkAsRead = async (notificationId: string) => {
    if (!isAuthenticated) return;
    const targetItem = notificationsRef.current.find((n) => n.name === notificationId);
    const wasUnread = targetItem ? targetItem.read === 0 : true;

    try {
      // Optimistic update
      setNotifications((prev) =>
        prev.map((n) => (n.name === notificationId ? { ...n, read: 1 } : n))
      );
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      await markNotificationAsRead(notificationId, scope);
    } catch (error) {
      console.error(`[${scope}] Failed to mark notification as read:`, error);
      fetchNotificationCount();
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!isAuthenticated) return;
    try {
      // Optimistic update
      setNotifications((prev) => prev.map((n) => ({ ...n, read: 1 })));
      setUnreadCount(0);
      await markAllNotificationsAsRead(scope);
    } catch (error) {
      console.error(`[${scope}] Failed to mark all notifications as read:`, error);
      fetchNotificationCount();
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const openDrawer = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  const navigateFromNotification = useCallback(
    async (rawUrl: string, item: Notification) => {
      if (!rawUrl) return;

      let path = rawUrl;
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        const match = rawUrl.match(/^https?:\/\/[^/?#]+([^?#]*)/i);
        path = match ? match[1] || '/' : rawUrl;
      }

      const lowerPath = path.toLowerCase();
      const lowerSubject = (item.subject || '').toLowerCase();
      const docType = (item.document_type || '').toLowerCase();
      const currentRole = ((role as string) || '').toLowerCase();

      // VentureLab deep-linking (works both inside VentureLab and from Student Portal)
      if (lowerPath.includes('/venturelab') || docType === 'venture' || docType.includes('bmc')) {
        let targetTab = 'Overview';
        if (lowerPath.includes('/discovery')) targetTab = 'Discovery';
        else if (lowerPath.includes('/canvas')) targetTab = 'Canvas';
        else if (lowerPath.includes('/ventures')) targetTab = 'My Ventures';
        else if (lowerPath.includes('/execution')) targetTab = 'Execution';
        else if (lowerPath.includes('/team')) targetTab = 'Team';

        const params: Record<string, any> = {};
        if (item.document_type === 'Venture' && item.document_name) {
          params.ventureId = item.document_name;
          await AsyncStorage.setItem('activeVentureId', item.document_name).catch(() => {});
        }

        if (scope === 'venturelab') {
          try {
            navigation.navigate('ModuleTabs', { screen: targetTab, params });
          } catch {
            navigation.navigate(targetTab, params);
          }
        } else {
          navigation.navigate('VentureLab', {
            screen: 'ModuleTabs',
            params: { screen: targetTab, params },
          });
        }
        return;
      }

      // Check if it's an LMS course link
      if (lowerPath.includes('/lms') || lowerPath.includes('/courses') || docType === 'course') {
        navigation.navigate('WebLms', {
          url: rawUrl || 'https://testwebstridenex.quantcloud.in/lms/courses?source=mobile',
        });
        return;
      }

      // STUDENT ROLE
      if (currentRole === 'student') {
        if (
          lowerPath.includes('campus-drive') ||
          lowerPath.includes('drives') ||
          docType.includes('drive') ||
          lowerSubject.includes('placement drive') ||
          lowerSubject.includes('campus placement')
        ) {
          navigation.navigate('Campus Drives');
          return;
        }
        if (lowerPath.includes('internship') || docType.includes('internship') || lowerSubject.includes('internship')) {
          navigation.navigate('ModuleTabs', { screen: 'Internships' });
          return;
        }
        if (lowerPath.includes('job') || docType.includes('job') || lowerSubject.includes('job')) {
          navigation.navigate('ModuleTabs', { screen: 'Jobs' });
          return;
        }
        if (lowerPath.includes('skill') || lowerPath.includes('ledger')) {
          navigation.navigate('ModuleTabs', { screen: 'Skill Ledger' });
          return;
        }
        if (lowerPath.includes('path')) {
          navigation.navigate('Skill Path');
          return;
        }
        if (lowerPath.includes('project') || docType.includes('project')) {
          navigation.navigate('ModuleTabs', { screen: 'Projects' });
          return;
        }
        if (lowerPath.includes('habit') || docType.includes('habit') || lowerSubject.includes('habit')) {
          navigation.navigate('ModuleTabs', { screen: 'Habits' });
          return;
        }
        if (lowerPath.includes('mentor')) {
          navigation.navigate('Mentors');
          return;
        }
        if (lowerPath.includes('community')) {
          navigation.navigate('Community');
          return;
        }
        if (lowerPath.includes('event')) {
          navigation.navigate('Events');
          return;
        }
        if (lowerPath.includes('short')) {
          navigation.navigate('Shorts');
          return;
        }
        if (lowerPath.includes('plan')) {
          navigation.navigate('Plans');
          return;
        }
        if (lowerPath.includes('resume')) {
          navigation.navigate('Resume');
          return;
        }
        if (lowerPath.includes('overview') || lowerPath.includes('dashboard')) {
          navigation.navigate('ModuleTabs', { screen: 'Overview' });
          return;
        }
      }

      // COLLEGE ROLE
      if (currentRole === 'college') {
        if (
          lowerPath.includes('campus-drive') ||
          lowerPath.includes('drive') ||
          docType.includes('drive') ||
          lowerSubject.includes('drive')
        ) {
          let tabParam: 'drives' | 'tracker' | 'eligibility' | 'stats' = 'drives';
          if (lowerPath.includes('tracker')) tabParam = 'tracker';
          else if (lowerPath.includes('eligibility')) tabParam = 'eligibility';
          else if (lowerPath.includes('stats')) tabParam = 'stats';
          navigation.navigate('ModuleTabs', { screen: 'Campus Drives', params: { tab: tabParam } });
          return;
        }
        if (lowerPath.includes('student') || lowerPath.includes('analytics')) {
          navigation.navigate('ModuleTabs', { screen: 'Student Analytics' });
          return;
        }
        if (lowerPath.includes('intervention')) {
          navigation.navigate('ModuleTabs', { screen: 'Interventions' });
          return;
        }
        if (lowerPath.includes('notice')) {
          navigation.navigate('ModuleTabs', { screen: 'Notice Board' });
          return;
        }
        if (lowerPath.includes('community')) {
          navigation.navigate('Community');
          return;
        }
        if (lowerPath.includes('plan')) {
          navigation.navigate('Plans');
          return;
        }
        if (lowerPath.includes('overview') || lowerPath.includes('dashboard')) {
          navigation.navigate('ModuleTabs', { screen: 'Overview' });
          return;
        }
      }

      // INDUSTRY ROLE
      if (currentRole === 'industry') {
        if (lowerPath.includes('pipeline')) {
          navigation.navigate('ModuleTabs', { screen: 'Pipeline' });
          return;
        }
        if (lowerPath.includes('project')) {
          navigation.navigate('ModuleTabs', { screen: 'Projects' });
          return;
        }
        if (lowerPath.includes('internship')) {
          navigation.navigate('ModuleTabs', { screen: 'Internships' });
          return;
        }
        if (lowerPath.includes('job')) {
          navigation.navigate('ModuleTabs', { screen: 'Job Profiles' });
          return;
        }
        if (lowerPath.includes('company') || lowerPath.includes('profile')) {
          navigation.navigate('Company Profile');
          return;
        }
        if (lowerPath.includes('community')) {
          navigation.navigate('Community');
          return;
        }
        if (lowerPath.includes('settings')) {
          navigation.navigate('Settings');
          return;
        }
        if (lowerPath.includes('plan')) {
          navigation.navigate('Plans');
          return;
        }
        if (lowerPath.includes('overview') || lowerPath.includes('dashboard')) {
          navigation.navigate('ModuleTabs', { screen: 'Overview' });
          return;
        }
      }

      // MENTOR ROLE
      if (currentRole === 'mentor') {
        if (lowerPath.includes('schedule')) {
          navigation.navigate('ModuleTabs', { screen: 'Schedule' });
          return;
        }
        if (lowerPath.includes('offering')) {
          navigation.navigate('ModuleTabs', { screen: 'Offerings' });
          return;
        }
        if (lowerPath.includes('request')) {
          navigation.navigate('ModuleTabs', { screen: 'Requests' });
          return;
        }
        if (lowerPath.includes('history') || lowerPath.includes('session')) {
          navigation.navigate('ModuleTabs', { screen: 'Session History' });
          return;
        }
        if (lowerPath.includes('payout')) {
          navigation.navigate('Payouts & Commission');
          return;
        }
        if (lowerPath.includes('community')) {
          navigation.navigate('Community');
          return;
        }
        if (lowerPath.includes('overview') || lowerPath.includes('dashboard')) {
          navigation.navigate('ModuleTabs', { screen: 'Overview' });
          return;
        }
      }

      // Fallback: If external URL outside StrideNex domain
      if (
        (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) &&
        !rawUrl.includes('quantcloud.in') &&
        !rawUrl.includes('stridenex')
      ) {
        Linking.openURL(rawUrl).catch((err) => {
          console.error('Error opening external notification link:', err);
        });
      }
    },
    [navigation, role, scope]
  );

  // Tapping an <a> inside raw HTML email_content
  const handleHtmlLinkPress = (rawUrl: string, item: Notification) => {
    setShowNotifications(false);
    if (item.read === 0) {
      handleMarkAsRead(item.name);
    }
    navigateFromNotification(rawUrl, item);
  };

  // Card Click / Tap per spec:
  // If unread -> mark_as_seen + decrement unread_count.
  // If item.href is non-empty -> navigate. If "" -> just mark as read.
  const handleNotificationCardPress = (item: Notification) => {
    if (item.read === 0) {
      handleMarkAsRead(item.name);
    }
    const targetUrl = (item.href !== undefined ? item.href : item.link) ?? '';
    if (targetUrl.trim()) {
      setShowNotifications(false);
      navigateFromNotification(targetUrl.trim(), item);
    }
  };

  const renderNotificationItem = ({ item, index }: { item: Notification; index: number }) => {
    const isUnread = item.read === 0;
    const hasHtml = isHtmlContent(item.email_content);
    const cleanedMsg = !hasHtml ? cleanNotificationMessage(item.email_content) : "";

    return (
      <Animated.View entering={FadeInRight.delay(Math.min(index, 10) * 25)}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleNotificationCardPress(item)}
          style={[styles.notificationItem, isUnread && styles.unreadItem]}
        >
          <View style={styles.notifIconBox}>
            {getNotificationIcon(item.subject)}
          </View>

          <View style={styles.notifContent}>
            <View style={styles.notifHeaderRow}>
              <Text
                style={[styles.notifTitle, isUnread && styles.unreadText, { flex: 1 }]}
                numberOfLines={2}
              >
                {item.subject || 'Notification'}
              </Text>
              {isUnread && (
                <TouchableOpacity
                  style={styles.itemCheckBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleMarkAsRead(item.name);
                  }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityLabel="Mark as read"
                >
                  <Check size={12} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>

            {hasHtml ? (
              <NotificationHtmlView
                html={item.email_content!}
                onLinkPress={(url) => handleHtmlLinkPress(url, item)}
              />
            ) : cleanedMsg ? (
              <Text style={styles.notifMsg}>
                {cleanedMsg}
              </Text>
            ) : null}

            <View style={styles.notifFooter}>
              <Clock size={11} color="#94A3B8" />
              <Text style={styles.notifTime}>{formatTime(item.creation)}</Text>
              {isUnread && <View style={styles.blueDot} />}
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const isVentureLabHeader = role === 'Entrepreneur' || title === 'VentureLab';
  const [searchOpen, setSearchOpen] = useState(false);
  const [resolvedUserInitials, setResolvedUserInitials] = useState<string>(() => {
    const valid = userFullName && userFullName !== 'Test User' ? userFullName : '';
    if (valid) return computeUserInitials(valid);
    if (userName) return computeUserInitials(userName.split('@')[0]);
    return 'U';
  });

  useEffect(() => {
    let mounted = true;
    const resolveInitials = async () => {
      const cleanFull = userFullName && userFullName !== 'Test User' ? userFullName.trim() : '';
      if (cleanFull) {
        if (mounted) setResolvedUserInitials(computeUserInitials(cleanFull));
        return;
      }
      try {
        const [first, last, storedFull, storedUser, storedEmail] = await AsyncStorage.multiGet([
          'userFirstName',
          'userLastName',
          'userFullName',
          'userName',
          'userEmail',
        ]);
        const firstVal = first?.[1]?.trim() || '';
        const lastVal = last?.[1]?.trim() || '';
        if (firstVal && firstVal !== 'Test') {
          if (mounted) setResolvedUserInitials(computeUserInitials(`${firstVal} ${lastVal}`.trim()));
          return;
        }
        const fullVal = storedFull?.[1]?.trim() || '';
        if (fullVal && fullVal !== 'Test User') {
          if (mounted) setResolvedUserInitials(computeUserInitials(fullVal));
          return;
        }
        const handleSource =
          userName ||
          storedUser?.[1]?.trim() ||
          storedEmail?.[1]?.trim() ||
          '';
        if (handleSource) {
          if (mounted) setResolvedUserInitials(computeUserInitials(handleSource.split('@')[0]));
          return;
        }
      } catch {
        // Ignore storage read failure and fall back cleanly
      }
      if (mounted) {
        setResolvedUserInitials(computeUserInitials(userName ? userName.split('@')[0] : 'User'));
      }
    };
    resolveInitials();
    return () => {
      mounted = false;
    };
  }, [userFullName, userName]);

  const handleSearchNavigate = (
    tab: string,
    params?: { ventureId?: string; ventureName?: string }
  ) => {
    try {
      navigation.navigate('ModuleTabs', { screen: tab, params });
    } catch {
      navigation.navigate(tab, params);
    }
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.topBarRow,
          {
            paddingTop: Math.max(insets.top, 10),
            height: 70 + insets.top,
            ...(isVentureLabHeader ? { paddingHorizontal: 12 } : { paddingHorizontal: spacing.lg }),
          },
        ]}
      >
        <View style={styles.leftSection}>
          {title === 'VentureLab' && role !== 'Entrepreneur' && (
            <TouchableOpacity
              style={styles.ventureBackBtn}
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) {
                  parent.navigate('ModuleTabs');
                } else if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('ModuleTabs');
                }
              }}
              activeOpacity={0.7}
            >
              <ChevronLeft color={colors.navy} size={22} />
            </TouchableOpacity>
          )}

          {showMenu ? (
            <TouchableOpacity
              style={[styles.menuBtn, isVentureLabHeader && styles.menuBtnCompact]}
              onPress={openDrawer}
              activeOpacity={0.7}
            >
              <Menu color={colors.navy} size={isVentureLabHeader ? 22 : 24} />
            </TouchableOpacity>
          ) : navigation.canGoBack() && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <ChevronLeft color={colors.navy} size={24} />
            </TouchableOpacity>
          )}

          <View style={[styles.brandRow, isVentureLabHeader && styles.brandRowCompact]}>
            <Image
              source={Logo}
              style={styles.logoImage}
              resizeMode="contain"
            />
            {isVentureLabHeader && (
              <View style={styles.ventureBadge}>
                <Text style={styles.ventureBadgeText} numberOfLines={1}>
                  VENTURELAB
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.rightSection}>
          {isVentureLabHeader && (
            <TouchableOpacity
              style={[styles.iconBtn, styles.iconBtnCompact]}
              onPress={() => setSearchOpen((prev) => !prev)}
              activeOpacity={0.7}
              accessibilityLabel={searchOpen ? 'Close search' : 'Search ventures, canvas and tasks'}
            >
              {searchOpen ? (
                <X color={colors.navy} size={20} />
              ) : (
                <Search color={colors.navy} size={20} />
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.iconBtn,
              isVentureLabHeader && [styles.iconBtnCompact, unreadCount > 9 && { marginRight: 5 }],
            ]}
            onPress={toggleNotifications}
            activeOpacity={0.7}
          >
            {unreadCount > 0 ? (
              <BellRing color={colors.navy} size={22} />
            ) : (
              <Bell color={colors.navy} size={22} />
            )}
            {unreadCount > 0 && (
              <View
                style={[
                  styles.unreadBadge,
                  unreadCount > 9 && { minWidth: 25, right: -8 },
                  unreadCount > 99 && { minWidth: 32, right: -10 },
                ]}
              >
                <Text
                  style={styles.unreadBadgeText}
                  allowFontScaling={false}
                  numberOfLines={1}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {isVentureLabHeader && (
            <TouchableOpacity
              style={styles.ventureAvatarBtn}
              onPress={openDrawer}
              activeOpacity={0.7}
            >
              <Text style={styles.ventureAvatarText}>{resolvedUserInitials}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isVentureLabHeader && searchOpen && (
        <VentureGlobalSearch
          onClose={() => setSearchOpen(false)}
          onNavigateTab={handleSearchNavigate}
        />
      )}

      {/* Notifications Popover Dropdown Modal */}
      <Modal
        visible={showNotifications}
        transparent={true}
        statusBarTranslucent={true}
        animationType="fade"
        onRequestClose={() => setShowNotifications(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowNotifications(false)}
          />
          <Animated.View
            entering={FadeIn.duration(200)}
            style={[
              styles.popoverDialog,
              { marginTop: insets.top + 54, marginRight: 12 }
            ]}
          >
            {/* Header matching Web */}
            <View style={styles.popoverHeader}>
              <View style={styles.headerLeft}>
                <Bell size={18} color="#0F172A" />
                <Text style={styles.popoverTitle}>Notifications</Text>
                {unreadCount > 0 && (
                  <View style={styles.unreadHeaderPill}>
                    <Text style={styles.unreadHeaderPillText}>
                      {unreadCount}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.headerRight}>
                {unreadCount > 0 && (
                  <TouchableOpacity
                    onPress={handleMarkAllAsRead}
                    style={styles.headerActionBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel="Mark all as read"
                  >
                    <CheckCheck size={18} color="#64748B" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setShowNotifications(false)}
                  style={styles.headerActionBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Close"
                >
                  <X size={18} color="#64748B" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Notification List / Loading / Empty */}
            {loading && !refreshing ? (
              <View style={styles.popoverLoading}>
                <ActivityIndicator size="small" color="#2563EB" />
              </View>
            ) : notifications.length > 0 ? (
              <FlatList
                data={notifications}
                renderItem={renderNotificationItem}
                keyExtractor={(item) => item.name}
                contentContainerStyle={styles.popoverList}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
                style={styles.listContainer}
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.3}
                ListFooterComponent={
                  notifications.length < total ? (
                    <View style={styles.loadMoreContainer}>
                      {loadingMore ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : (
                        <TouchableOpacity
                          style={styles.loadMoreBtn}
                          onPress={handleLoadMore}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.loadMoreBtnText}>Load more</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : null
                }
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => fetchNotifications(true, unreadOnly)}
                    colors={['#2563EB']}
                  />
                }
              />
            ) : (
              <View style={styles.popoverEmpty}>
                <Bell size={32} color="#CBD5E1" />
                <Text style={styles.popoverEmptyText}>No notifications</Text>
                <Text style={styles.popoverEmptySub}>You're all caught up!</Text>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>

      {/* Logging Out Modal */}
      <Modal visible={isLoggingOut} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
          <Text style={styles.loggingOutText}>Logging out...</Text>
        </View>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal visible={showLogoutModal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: 'white', padding: 24, borderRadius: 16, width: '85%', alignItems: 'center' }}>
            <LogOut size={40} color="#DC2626" style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, textAlign: 'center', color: '#1E293B' }}>
              Confirm Logout
            </Text>
            <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 20, lineHeight: 18 }}>
              Are you sure you want to log out of your account?
            </Text>
            <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between' }}>
              <TouchableOpacity
                style={{ flex: 1, marginRight: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' }}
                onPress={() => setShowLogoutModal(false)}
              >
                <Text style={{ color: '#64748B', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, marginLeft: 8, backgroundColor: '#DC2626', padding: 12, borderRadius: 12, alignItems: 'center' }}
                onPress={confirmLogout}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    zIndex: 10,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  ventureBackBtn: {
    padding: 2,
    marginRight: 0,
  },
  backBtn: {
    marginRight: spacing.sm,
    padding: spacing.sm,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 107, 0, 0.05)',
  },
  menuBtn: {
    marginRight: spacing.md,
    padding: spacing.sm,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 107, 0, 0.05)',
  },
  menuBtnCompact: {
    marginRight: 4,
    padding: 5,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginRight: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  brandRowCompact: {
    gap: 4,
  },
  logoImage: {
    height: 40,
    width: 120,
  },
  ventureBadge: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FFEDD5',
    flexShrink: 0,
  },
  ventureBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#EA580C',
    letterSpacing: 0.3,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  iconBtn: {
    padding: 8,
    marginLeft: spacing.xs,
    position: 'relative',
    overflow: 'visible',
  },
  iconBtnCompact: {
    padding: 4,
    marginLeft: 0,
  },
  ventureAvatarBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  ventureAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -5,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 19,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 12,
    flexShrink: 0,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  popoverDialog: {
    width: POPOVER_WIDTH,
    maxHeight: Math.min(SCREEN_HEIGHT * 0.8, 620),
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  popoverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  popoverTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  unreadHeaderPill: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  unreadHeaderPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  loadMoreContainer: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  loadMoreBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F0FBD',
  },
  listContainer: {
    maxHeight: Math.min(SCREEN_HEIGHT * 0.66, 500),
  },
  popoverList: {
    paddingVertical: 4,
  },
  notificationItem: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
    backgroundColor: '#FFFFFF',
  },
  unreadItem: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
  },
  notifIconBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  notifContent: {
    flex: 1,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 3,
  },
  unreadText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  htmlViewContainer: {
    width: '100%',
    marginVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  notifMsg: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 6,
  },
  notifFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  notifTime: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  blueDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
    marginLeft: 4,
  },
  itemCheckBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  popoverLoading: {
    padding: 40,
    alignItems: 'center',
  },
  popoverEmpty: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverEmptyText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  popoverEmptySub: {
    marginTop: 4,
    fontSize: 12,
    color: '#94A3B8',
  },
  loaderOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loggingOutText: {
    marginTop: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  }
});
