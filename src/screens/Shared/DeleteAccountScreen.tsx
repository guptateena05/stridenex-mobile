import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import {
  AccountDeletionPreview,
  confirmAccountDeletion,
  getAccountDeletionPreview,
  requestWebDeletionOtp,
  verifyWebDeletionOtp,
} from '@/api/onboarding.services';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DELETION_REASONS = [
  'No longer using StrideNex',
  'Switching to another account',
  'Privacy concerns',
  'Completed goals',
  'Other',
];

function extractErrorText(error: any, fallback: string): string {
  const raw =
    error?.response?.data?.message?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.replace(/<[^>]*>/g, '').trim();
  }
  return fallback;
}

function formatNestedValue(val: unknown): string {
  if (val == null || val === '' || val === false) return '';
  if (val === true) return 'Yes';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  if (Array.isArray(val)) {
    return val.map(formatNestedValue).filter(Boolean).join(', ');
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, any>;
    const direct =
      obj.message ||
      obj.description ||
      obj.summary ||
      obj.label ||
      obj.title ||
      obj.detail ||
      obj.note ||
      obj.reason ||
      obj.name;
    if (typeof direct === 'string' && direct.trim()) {
      const count = typeof obj.count === 'number' ? ` (${obj.count})` : '';
      return `${direct.trim()}${count}`;
    }
    return Object.entries(obj)
      .map(([subK, subV]) => {
        const subLabel = subK.replace(/_/g, ' ');
        if (subV == null || subV === '' || subV === false) return '';
        if (subV === true) return subLabel;
        const formattedSub = formatNestedValue(subV);
        return formattedSub ? `${subLabel}: ${formattedSub}` : '';
      })
      .filter(Boolean)
      .join(' • ');
  }
  return String(val);
}

function normalizeDisplayItems(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === 'string') return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) {
    return value.map(formatNestedValue).filter(Boolean);
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, any>)
      .map(([k, v]) => {
        const label = k.replace(/_/g, ' ');
        if (v == null || v === false || v === '') return '';
        if (v === true) return label;
        if (Array.isArray(v)) {
          const joined = v.map(formatNestedValue).filter(Boolean).join(', ');
          return joined ? `${label}: ${joined}` : `${label}: ${v.length}`;
        }
        if (typeof v === 'object') {
          const nested = formatNestedValue(v);
          return nested ? `${label}: ${nested}` : label;
        }
        return `${label}: ${String(v)}`;
      })
      .filter(Boolean);
  }
  return [];
}

export const DeleteAccountScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { userName, role, isAuthenticated, logout } = useAuth();

  // Preview state (loaded automatically when authenticated, or after OTP when guest)
  const [preview, setPreview] = useState<AccountDeletionPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Guest OTP fallback state (only used when !isAuthenticated)
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpiresSecondsLeft, setOtpExpiresSecondsLeft] = useState(0);
  const [otpSentBanner, setOtpSentBanner] = useState<string | null>(null);
  const [otpVerifiedBanner, setOtpVerifiedBanner] = useState<string | null>(null);
  const [deletionToken, setDeletionToken] = useState('');

  const [reason, setReason] = useState('');
  const [acknowledgedTerms, setAcknowledgedTerms] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletionReceipt, setDeletionReceipt] = useState<{
    message: string;
    receipt: any;
  } | null>(null);

  const loadAuthenticatedPreview = useCallback(async () => {
    setLoadingPreview(true);
    setPreviewError(null);
    try {
      const res = await getAccountDeletionPreview();
      const raw = res as any;
      const normalizedPreview: AccountDeletionPreview =
        raw?.preview && typeof raw.preview === 'object' ? raw.preview : raw;
      setPreview(normalizedPreview);
      if (normalizedPreview?.user?.email) {
        setEmail(normalizedPreview.user.email);
      }
    } catch (error: any) {
      setPreviewError(
        extractErrorText(
          error,
          'Could not load account deletion preview. Please try again.'
        )
      );
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      void loadAuthenticatedPreview();
      return;
    }
    let mounted = true;
    AsyncStorage.getItem('userEmail')
      .then((stored) => {
        const candidate =
          (stored && stored.includes('@') ? stored : null) ||
          (userName && userName.includes('@') ? userName : null);
        if (mounted && candidate) setEmail(candidate.trim());
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, loadAuthenticatedPreview, userName]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (otpExpiresSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setOtpExpiresSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpExpiresSecondsLeft]);

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (otpSent || otpVerified || otp || deletionToken || preview) {
      setOtpSent(false);
      setOtpVerified(false);
      setOtp('');
      setResendCooldown(0);
      setOtpExpiresSecondsLeft(0);
      setOtpSentBanner(null);
      setOtpVerifiedBanner(null);
      setDeletionToken('');
      setPreview(null);
    }
    setStatusFeedback(null);
  };

  const handleOtpChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 6);
    setOtp(cleaned);
    if (otpVerified) {
      setOtpVerified(false);
      setOtpVerifiedBanner(null);
      setDeletionToken('');
      setPreview(null);
    }
    setStatusFeedback(null);
  };

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setStatusFeedback({
        type: 'error',
        text: 'Please enter a valid registered email address.',
      });
      return;
    }

    setSendingOtp(true);
    setStatusFeedback(null);
    setOtpVerified(false);
    setOtp('');
    setOtpSentBanner(null);
    setOtpVerifiedBanner(null);
    setOtpExpiresSecondsLeft(0);
    setDeletionToken('');
    setPreview(null);

    try {
      const response = await requestWebDeletionOtp(cleanEmail);
      const expirySeconds =
        typeof response?.expires_in_seconds === 'number' && response.expires_in_seconds > 0
          ? response.expires_in_seconds
          : typeof response?.expires_in_minutes === 'number' && response.expires_in_minutes > 0
            ? response.expires_in_minutes * 60
            : 600;
      const sentMsg =
        response?.message ||
        `Verification OTP sent to ${cleanEmail}.`;
      setOtpSent(true);
      setResendCooldown(60);
      setOtpExpiresSecondsLeft(expirySeconds);
      setOtpSentBanner(sentMsg);
      setStatusFeedback(null);
    } catch (error: any) {
      setStatusFeedback({
        type: 'error',
        text: extractErrorText(
          error,
          'Failed to send verification code. Please try again.'
        ),
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setStatusFeedback({
        type: 'error',
        text: 'Please enter a valid email address.',
      });
      return;
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      setStatusFeedback({
        type: 'error',
        text: 'Enter the exact 6-digit numeric OTP.',
      });
      return;
    }

    setVerifyingOtp(true);
    setStatusFeedback(null);

    try {
      const response = await verifyWebDeletionOtp(cleanEmail, cleanOtp);
      if (!response?.success || !response?.deletion_token) {
        throw new Error(response?.message || 'Invalid or expired OTP.');
      }
      const verifiedMsg =
        response?.message || 'OTP verified successfully! Account preview loaded.';
      setDeletionToken(response.deletion_token);
      setPreview(response.preview || ({ can_delete: true } as AccountDeletionPreview));
      setOtpVerified(true);
      setOtpExpiresSecondsLeft(0);
      setOtpVerifiedBanner(verifiedMsg);
      setStatusFeedback(null);
    } catch (error: any) {
      setOtpVerified(false);
      setDeletionToken('');
      setPreview(null);
      setStatusFeedback({
        type: 'error',
        text: extractErrorText(
          error,
          'OTP verification failed. Please check the 6-digit code and retry.'
        ),
      });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const blockers = useMemo(() => normalizeDisplayItems(preview?.blockers), [preview]);
  const warnings = useMemo(() => normalizeDisplayItems(preview?.warnings), [preview]);
  const willBeDeleted = useMemo(() => normalizeDisplayItems(preview?.will_be_deleted), [preview]);
  const willBeRetained = useMemo(() => normalizeDisplayItems(preview?.will_be_retained), [preview]);

  const blockedByBackend = preview ? preview.can_delete === false || blockers.length > 0 : false;
  const identityReady = isAuthenticated ? Boolean(preview && !loadingPreview && !previewError) : Boolean(otpVerified && deletionToken);
  const canDelete =
    identityReady &&
    !blockedByBackend &&
    acknowledgedTerms &&
    !deleting &&
    !deletionReceipt;

  const finalizeSessionCleanup = useCallback(async () => {
    await AsyncStorage.multiRemove([
      'token',
      'apiKey',
      'api_key',
      'apiSecret',
      'api_secret',
    ]);
    if (isAuthenticated) {
      await logout();
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Auth', params: { screen: 'Login' } }],
      });
    }
  }, [isAuthenticated, logout, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (deletionReceipt) {
        void finalizeSessionCleanup();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [deletionReceipt, finalizeSessionCleanup]);

  const handleConfirmDelete = async () => {
    if (!identityReady || confirmText.trim() !== 'DELETE') return;
    setDeleting(true);
    setStatusFeedback(null);

    try {
      const payload = isAuthenticated
        ? {
            confirm_text: 'DELETE',
            reason: reason || undefined,
          }
        : {
            email: email.trim().toLowerCase(),
            deletion_token: deletionToken,
            confirm_text: 'DELETE',
            reason: reason || undefined,
          };

      const res = await confirmAccountDeletion(payload);
      setShowConfirmModal(false);

      if (res?.success === false) {
        throw new Error(res?.message || 'Could not delete account.');
      }

      // Immediately scrub stored credentials so app restarts do not re-authenticate.
      await AsyncStorage.multiRemove([
        'token',
        'apiKey',
        'api_key',
        'apiSecret',
        'api_secret',
      ]);

      const successMsg =
        (typeof res?.message === 'string' && res.message) ||
        'Your StrideNex account has been permanently deleted.';

      setDeletionReceipt({
        message: successMsg,
        receipt: res?.receipt || res,
      });

      Alert.alert('Account Deleted', successMsg, [{ text: 'OK' }]);
    } catch (error: any) {
      setShowConfirmModal(false);
      setStatusFeedback({
        type: 'error',
        text: extractErrorText(
          error,
          'An unexpected error occurred while deleting your account.'
        ),
      });
    } finally {
      setDeleting(false);
    }
  };

  const displayEmail =
    preview?.user?.email ||
    email ||
    (userName && userName.includes('@') ? userName : '') ||
    'your account';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (deletionReceipt) {
              void finalizeSessionCleanup();
              return;
            }
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Auth', params: { screen: 'Login' } }],
              });
            }
          }}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Delete Account</Text>
          <Text style={styles.headerSub}>
            {role ? `${role} Account • ` : ''}Permanent Data Removal
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Warning Banner */}
          <View style={styles.warningCard}>
            <View style={styles.warningIconWrap}>
              <AlertTriangle size={20} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.warningTitle}>
                Terms of Account Deletion
              </Text>
              <Text style={styles.warningDesc}>
                Deleting your StrideNex account is permanent and irreversible.
                Your PII is scrubbed, upcoming sessions are cancelled, billing
                packages expire, and all sessions &amp; API keys are revoked.
              </Text>
            </View>
          </View>

          {/* In-App Preview Loading / Error */}
          {isAuthenticated && loadingPreview && (
            <View style={styles.card}>
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
                <Text style={styles.loadingText}>
                  Checking account eligibility and deletion preview...
                </Text>
              </View>
            </View>
          )}

          {isAuthenticated && previewError && !loadingPreview && (
            <View style={styles.card}>
              <View style={[styles.feedbackBox, styles.feedbackError, { marginBottom: 12 }]}>
                <Text style={[styles.feedbackText, { color: '#991B1B' }]}>
                  {previewError}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={loadAuthenticatedPreview}
                activeOpacity={0.8}
              >
                <RefreshCw size={15} color="#FFFFFF" />
                <Text style={styles.retryBtnText}>Retry Loading Preview</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Guest OTP Card (shown only if not authenticated) */}
          {!isAuthenticated && !deletionReceipt && (
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <ShieldAlert size={18} color="#DC2626" />
                <Text style={[styles.cardTitle, { marginBottom: 0 }]}>
                  Verify Your Email via OTP
                </Text>
              </View>

              <Text style={styles.fieldLabel}>Registered Email ID *</Text>
              <Text style={styles.fieldHint}>
                We will send a 6-digit OTP (valid for 10 minutes).
              </Text>
              <View style={styles.inputActionRow}>
                <View
                  style={[
                    styles.inputWrap,
                    otpVerified && styles.inputWrapVerified,
                  ]}
                >
                  <Mail size={16} color="#64748B" />
                  <TextInput
                    style={styles.textInput}
                    value={email}
                    onChangeText={handleEmailChange}
                    placeholder="you@example.com"
                    placeholderTextColor="#94A3B8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!deleting}
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.sendOtpBtn,
                    (sendingOtp || deleting || resendCooldown > 0) &&
                      styles.btnDisabled,
                  ]}
                  onPress={handleSendOtp}
                  disabled={sendingOtp || deleting || resendCooldown > 0}
                  activeOpacity={0.8}
                >
                  {sendingOtp ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.sendOtpBtnText}>
                      {otpSent
                        ? resendCooldown > 0
                          ? `${resendCooldown}s`
                          : 'Resend'
                        : 'Send OTP'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {otpSent && otpSentBanner && !otpVerified && (
                <View style={styles.inlineOtpSentBox}>
                  <CheckCircle2 size={15} color="#059669" />
                  <Text style={styles.inlineOtpSentText}>{otpSentBanner}</Text>
                  <Text style={styles.inlineOtpTimerText}>
                    {otpExpiresSecondsLeft > 0
                      ? `${Math.floor(otpExpiresSecondsLeft / 60)}:${String(otpExpiresSecondsLeft % 60).padStart(2, '0')}`
                      : 'Expired'}
                  </Text>
                </View>
              )}

              <View
                style={[
                  styles.otpBox,
                  otpVerified && styles.otpBoxVerified,
                  !otpSent && !otpVerified && styles.otpBoxInactive,
                ]}
              >
                <View style={styles.otpHeaderRow}>
                  <Text style={styles.fieldLabel}>
                    6-Digit Verification Code (OTP)
                  </Text>
                  {otpVerified && (
                    <View style={styles.verifiedBadge}>
                      <CheckCircle2 size={13} color="#059669" />
                      <Text style={styles.verifiedBadgeText}>Verified</Text>
                    </View>
                  )}
                </View>
                <View style={styles.inputActionRow}>
                  <TextInput
                    style={[styles.otpInput, !otpSent && styles.otpInputDisabled]}
                    value={otp}
                    onChangeText={handleOtpChange}
                    placeholder="6-digit OTP"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={otpSent && !otpVerified && !deleting}
                  />
                  <TouchableOpacity
                    style={[
                      styles.verifyOtpBtn,
                      (!otpSent ||
                        otpVerified ||
                        verifyingOtp ||
                        deleting ||
                        otp.trim().length !== 6) &&
                        styles.verifyBtnDisabled,
                    ]}
                    onPress={handleVerifyOtp}
                    disabled={
                      !otpSent ||
                      otpVerified ||
                      verifyingOtp ||
                      deleting ||
                      otp.trim().length !== 6
                    }
                    activeOpacity={0.8}
                  >
                    {verifyingOtp ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text
                        style={[
                          styles.verifyOtpBtnText,
                          (!otpSent ||
                            otpVerified ||
                            otp.trim().length !== 6) && { color: '#64748B' },
                        ]}
                      >
                        {otpVerified ? 'Verified' : 'Verify OTP'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
                {otpVerified && otpVerifiedBanner && (
                  <View style={styles.inlineOtpVerifiedBox}>
                    <CheckCircle2 size={15} color="#047857" />
                    <Text style={styles.inlineOtpVerifiedText}>{otpVerifiedBanner}</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Account Deletion Preview Card (User, Blockers, Warnings, Deleted/Retained) */}
          {preview && !deletionReceipt && (
            <View style={styles.card}>
              <View style={styles.userBanner}>
                <View style={styles.userIconBox}>
                  <UserCheck size={20} color={colors.primary.DEFAULT} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userNameTxt}>
                    {preview.user?.full_name || 'Your StrideNex Account'}
                  </Text>
                  <Text style={styles.userEmailTxt} numberOfLines={1}>
                    {preview.user?.email || displayEmail}
                  </Text>
                  {Array.isArray(preview.user?.user_types) &&
                    preview.user.user_types.length > 0 && (
                      <View style={styles.userTypesRow}>
                        {preview.user.user_types.map((t, idx) => (
                          <View key={idx} style={styles.userTypeChip}>
                            <Text style={styles.userTypeChipText}>{t}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                </View>
              </View>

              {blockers.length > 0 && (
                <View style={styles.blockerBox}>
                  <View style={styles.boxHeadingRow}>
                    <AlertCircle size={16} color="#DC2626" />
                    <Text style={styles.blockerHeading}>
                      Blockers Preventing Deletion
                    </Text>
                  </View>
                  {blockers.map((item, idx) => (
                    <Text key={idx} style={styles.blockerText}>
                      • {item}
                    </Text>
                  ))}
                </View>
              )}

              {warnings.length > 0 && (
                <View style={styles.amberBox}>
                  <View style={styles.boxHeadingRow}>
                    <AlertTriangle size={16} color="#B45309" />
                    <Text style={styles.amberHeading}>Account Warnings</Text>
                  </View>
                  {warnings.map((item, idx) => (
                    <Text key={idx} style={styles.amberText}>
                      • {item}
                    </Text>
                  ))}
                </View>
              )}

              {willBeDeleted.length > 0 && (
                <View style={styles.impactSection}>
                  <Text style={styles.impactRedTitle}>
                    Will Be Scrubbed / Deleted
                  </Text>
                  {willBeDeleted.map((item, idx) => (
                    <View key={idx} style={styles.termRow}>
                      <View style={styles.bulletDot} />
                      <Text style={styles.termText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}

              {willBeRetained.length > 0 && (
                <View style={styles.impactSection}>
                  <Text style={styles.impactSlateTitle}>
                    Retained (Anonymized / Statutory)
                  </Text>
                  {willBeRetained.map((item, idx) => (
                    <View key={idx} style={styles.termRow}>
                      <View style={[styles.bulletDot, { backgroundColor: '#64748B' }]} />
                      <Text style={styles.termText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* General Terms Checklist Card */}
          {!deletionReceipt && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>What Happens When You Delete</Text>
              <View style={styles.termList}>
                <View style={styles.termRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.termText}>
                    <Text style={styles.termBold}>PII &amp; Sessions: </Text>
                    Personal details are atomically scrubbed/deleted and all
                    active sessions &amp; API keys are revoked immediately.
                  </Text>
                </View>
                <View style={styles.termRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.termText}>
                    <Text style={styles.termBold}>
                      Sessions &amp; Billing Packages:{' '}
                    </Text>
                    Upcoming mentorship sessions are cancelled and active billing
                    packages expire without automatic refund.
                  </Text>
                </View>
                <View style={styles.termRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.termText}>
                    <Text style={styles.termBold}>
                      Anonymized &amp; Legal Records:{' '}
                    </Text>
                    Anonymized billing, payout, and shared organizational records
                    are preserved per DPDP Act 2023 &amp; tax compliance.
                  </Text>
                </View>
                {otpVerified && otpVerifiedBanner && (
                  <View style={styles.inlineOtpVerifiedBox}>
                    <CheckCircle2 size={15} color="#047857" />
                    <Text style={styles.inlineOtpVerifiedText}>{otpVerifiedBanner}</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Reason, Confirmation Checkbox & Delete Action */}
          {!deletionReceipt ? (
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>
                Reason for Leaving (Optional)
              </Text>
              <View style={styles.reasonChipsWrap}>
                {DELETION_REASONS.map((item) => {
                  const selected = reason === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[
                        styles.reasonChip,
                        selected && styles.reasonChipSelected,
                      ]}
                      onPress={() => setReason(selected ? '' : item)}
                      disabled={deleting}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.reasonChipText,
                          selected && styles.reasonChipTextSelected,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setAcknowledgedTerms((prev) => !prev)}
                disabled={deleting}
                activeOpacity={0.75}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    acknowledgedTerms && styles.checkboxBoxChecked,
                  ]}
                >
                  {acknowledgedTerms && <Check size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.checkboxLabel}>
                  I have read the Terms of Account Deletion and account preview,
                  and understand that this action is permanent and cannot be
                  undone.
                </Text>
              </TouchableOpacity>

              {statusFeedback && (
                <View
                  style={[
                    styles.feedbackBox,
                    statusFeedback.type === 'success'
                      ? styles.feedbackSuccess
                      : statusFeedback.type === 'error'
                        ? styles.feedbackError
                        : styles.feedbackInfo,
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackText,
                      statusFeedback.type === 'success'
                        ? { color: '#065F46' }
                        : statusFeedback.type === 'error'
                          ? { color: '#991B1B' }
                          : { color: '#1E3A8A' },
                    ]}
                  >
                    {statusFeedback.text}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.deleteButton,
                  !canDelete && styles.deleteButtonDisabled,
                ]}
                onPress={() => {
                  setConfirmText('');
                  setShowConfirmModal(true);
                }}
                disabled={!canDelete}
                activeOpacity={0.85}
              >
                {identityReady && !blockedByBackend ? (
                  <Trash2 size={18} color={canDelete ? '#FFFFFF' : '#64748B'} />
                ) : (
                  <Lock size={18} color="#64748B" />
                )}
                <Text
                  style={[
                    styles.deleteButtonText,
                    !canDelete && styles.deleteButtonTextDisabled,
                  ]}
                >
                  {deleting ? 'Processing...' : 'Delete Account'}
                </Text>
              </TouchableOpacity>

              {blockedByBackend ? (
                <Text style={[styles.helperCaption, { color: '#B91C1C' }]}>
                  Resolve the blockers listed above before deleting your account.
                </Text>
              ) : !identityReady ? (
                <Text style={styles.helperCaption}>
                  {isAuthenticated
                    ? 'Waiting for account deletion preview to finish loading.'
                    : 'Verify your email OTP above to enable account deletion.'}
                </Text>
              ) : !acknowledgedTerms ? (
                <Text style={styles.helperCaption}>
                  Check the confirmation box above to activate Delete Account.
                </Text>
              ) : null}
            </View>
          ) : (
            /* Deletion Receipt View */
            <View style={styles.receiptCard}>
              <View style={styles.receiptHeader}>
                <CheckCircle2 size={24} color="#059669" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.receiptTitle}>Account Deletion Receipt</Text>
                  <Text style={styles.receiptSub}>{deletionReceipt.message}</Text>
                </View>
              </View>
              {deletionReceipt.receipt &&
                typeof deletionReceipt.receipt === 'object' && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.receiptDetailsBox}>
                      {deletionReceipt.receipt.deleted_at ? (
                        <View style={styles.receiptRow}>
                          <Text style={styles.receiptKey}>Deleted At</Text>
                          <Text style={styles.receiptVal}>
                            {new Date(deletionReceipt.receipt.deleted_at).toLocaleString()}
                          </Text>
                        </View>
                      ) : null}
                      {Array.isArray(deletionReceipt.receipt.user_types) &&
                        deletionReceipt.receipt.user_types.length > 0 && (
                          <View style={styles.receiptRow}>
                            <Text style={styles.receiptKey}>Account Types</Text>
                            <Text style={styles.receiptVal}>
                              {deletionReceipt.receipt.user_types.join(', ')}
                            </Text>
                          </View>
                        )}
                      {deletionReceipt.receipt.deleted_summary &&
                        typeof deletionReceipt.receipt.deleted_summary === 'object' && (
                          <View style={{ marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 4 }}>
                            <Text style={styles.receiptKey}>Removed Records Summary</Text>
                            {Object.entries(deletionReceipt.receipt.deleted_summary as Record<string, any>)
                              .filter(([, count]) => Number(count) > 0)
                              .map(([k, v]) => (
                                <View key={k} style={styles.receiptRow}>
                                  <Text style={[styles.receiptKey, { fontWeight: '500' }]}>
                                    • {k.replace(/_/g, ' ')}
                                  </Text>
                                  <Text style={styles.receiptVal}>{String(v)}</Text>
                                </View>
                              ))}
                          </View>
                        )}
                      {deletionReceipt.receipt.retained_summary &&
                        typeof deletionReceipt.receipt.retained_summary === 'object' &&
                        Object.values(deletionReceipt.receipt.retained_summary as Record<string, any>).some(
                          (count) => Number(count) > 0
                        ) && (
                          <View style={{ marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 4 }}>
                            <Text style={styles.receiptKey}>Anonymized Legal / Billing Records</Text>
                            {Object.entries(deletionReceipt.receipt.retained_summary as Record<string, any>)
                              .filter(([, count]) => Number(count) > 0)
                              .map(([k, v]) => (
                                <View key={k} style={styles.receiptRow}>
                                  <Text style={[styles.receiptKey, { fontWeight: '500' }]}>
                                    • {k.replace(/_/g, ' ')}
                                  </Text>
                                  <Text style={styles.receiptVal}>{String(v)}</Text>
                                </View>
                              ))}
                          </View>
                        )}
                    </View>
                    {deletionReceipt.receipt.retention_policy_note ? (
                      <View style={styles.receiptDetailsBox}>
                        <Text style={[styles.receiptKey, { color: '#0F172A' }]}>
                          Retention Policy Note
                        </Text>
                        <Text style={{ fontSize: 12, color: '#475569', lineHeight: 18 }}>
                          {String(deletionReceipt.receipt.retention_policy_note)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                )}
              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => {
                  void finalizeSessionCleanup();
                }}
              >
                <Text style={styles.doneBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Final Confirmation Modal requiring "DELETE" */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setShowConfirmModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <Trash2 size={28} color="#DC2626" />
            </View>
            <Text style={styles.modalTitle}>Confirm Permanent Deletion</Text>
            <Text style={styles.modalMessage}>
              You are about to permanently delete{' '}
              <Text style={{ fontWeight: '700', color: '#0F172A' }}>
                {displayEmail}
              </Text>
              . Upcoming sessions will be cancelled, active billing packages will
              expire, and all sessions &amp; API keys will be revoked.
            </Text>

            <View style={{ width: '100%', marginBottom: 18 }}>
              <Text style={styles.modalInputLabel}>
                Type <Text style={{ fontWeight: '900' }}>DELETE</Text> to confirm
              </Text>
              <TextInput
                style={styles.modalConfirmInput}
                value={confirmText}
                onChangeText={setConfirmText}
                placeholder="DELETE"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!deleting}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowConfirmModal(false)}
                disabled={deleting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalDeleteBtn,
                  (deleting || confirmText.trim() !== 'DELETE') && {
                    opacity: 0.45,
                  },
                ]}
                onPress={handleConfirmDelete}
                disabled={deleting || confirmText.trim() !== 'DELETE'}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDeleteText}>Delete Forever</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    borderRadius: 14,
    padding: 14,
  },
  warningIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#991B1B',
  },
  warningDesc: {
    fontSize: 13,
    color: '#7F1D1D',
    marginTop: 3,
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  retryBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary.DEFAULT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  userBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  userIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userNameTxt: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  userEmailTxt: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  userTypesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  userTypeChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  userTypeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  blockerBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 4,
  },
  boxHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  blockerHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
  },
  blockerText: {
    fontSize: 12.5,
    color: '#7F1D1D',
    lineHeight: 18,
  },
  amberBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 4,
  },
  amberHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  amberText: {
    fontSize: 12.5,
    color: '#78350F',
    lineHeight: 18,
  },
  impactSection: {
    marginTop: 6,
    gap: 6,
  },
  impactRedTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#B91C1C',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  impactSlateTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#475569',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  termList: {
    gap: 10,
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DC2626',
    marginTop: 7,
  },
  termText: {
    flex: 1,
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  termBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  fieldHint: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
  },
  inputActionRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  inputWrapVerified: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  sendOtpBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 92,
  },
  sendOtpBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  otpBox: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  otpBoxInactive: {
    opacity: 0.7,
  },
  otpBoxVerified: {
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
  },
  otpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  inlineOtpSentBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  inlineOtpSentText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  inlineOtpTimerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#047857',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  inlineOtpVerifiedBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#D1FAE5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  inlineOtpVerifiedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  otpInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 3,
    color: '#0F172A',
  },
  otpInputDisabled: {
    backgroundColor: '#F1F5F9',
    color: '#94A3B8',
  },
  verifyOtpBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 96,
  },
  verifyBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  verifyOtpBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reasonChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    marginBottom: 14,
  },
  reasonChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  reasonChipSelected: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: '#EEF2FF',
  },
  reasonChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  reasonChipTextSelected: {
    color: colors.primary.DEFAULT,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: {
    borderColor: '#DC2626',
    backgroundColor: '#DC2626',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
  feedbackBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feedbackInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  deleteButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteButtonDisabled: {
    backgroundColor: '#E2E8F0',
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  deleteButtonTextDisabled: {
    color: '#64748B',
  },
  helperCaption: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
  receiptCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 18,
    gap: 12,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  receiptTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#065F46',
  },
  receiptSub: {
    fontSize: 13,
    color: '#047857',
    marginTop: 2,
    lineHeight: 19,
  },
  receiptDetailsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    padding: 12,
    gap: 8,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  receiptKey: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'capitalize',
  },
  receiptVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
    textAlign: 'right',
  },
  doneBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  modalIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 13.5,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  modalInputLabel: {
    fontSize: 12.5,
    color: '#334155',
    marginBottom: 6,
    fontWeight: '600',
  },
  modalConfirmInput: {
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  modalDeleteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default DeleteAccountScreen;
