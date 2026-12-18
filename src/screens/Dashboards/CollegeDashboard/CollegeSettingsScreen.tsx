import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  FlatList,
  Switch,
  Clipboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInUp } from 'react-native-reanimated';
import {
  Users,
  UserPlus,
  Mail,
  Phone,
  Briefcase,
  Shield,
  ShieldCheck,
  Crown,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  X,
  Check,
  Lock,
  Eye,
  EyeOff,
  GraduationCap,
  UserCheck,
  ChevronDown,
  AlertCircle,
  AlertTriangle,
  HardDrive,
  Copy,
  Building2,
  Plus,
  ArrowRight,
} from 'lucide-react-native';
import { typography } from '@/theme/typography';
import { useAuth } from '@/context/AuthContext';
import { getCollegeDetails, getMasterData } from '@/api/college.services';
import {
  createDesignation,
  getIndustryMembers,
  addIndustryMember,
  updateIndustryMember,
  removeIndustryMember,
  toggleMemberStatus,
  getStorageQuotaStatus,
  IndustryMember,
  MemberQuotaInfo,
  StorageQuotaStatus,
} from '@/api/industry.services';
import { Alert } from '@/utils/alert';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

interface MemberFormState {
  row_id: number | string | null;
  salutation: string;
  first_name: string;
  last_name: string;
  designation: string;
  email: string;
  contact_no: string;
  member_type: string;
  password: string;
}

const INITIAL_FORM: MemberFormState = {
  row_id: null,
  salutation: 'Mr',
  first_name: '',
  last_name: '',
  designation: '',
  email: '',
  contact_no: '',
  member_type: 'Member',
  password: '',
};

const SALUTATIONS = ['Mr', 'Ms', 'Mrs', 'Dr', 'Prof'];
const MEMBER_TYPES = ['Member', 'Instructor'] as const;

const isQuotaBlocked = (quota: MemberQuotaInfo | null | undefined): boolean => {
  if (!quota) return false;
  const max = Number(quota.max_users) || 0;
  return Boolean(quota.is_locked) || quota.can_add_more === false || quota.active_users >= max;
};

const getQuotaMessage = (quota: MemberQuotaInfo | null | undefined): string => {
  if (!quota) return '';
  if (quota.quota_message) return quota.quota_message;
  const max = Number(quota.max_users) || 0;
  if (max <= 0) {
    return `Your current plan (${quota.active_package || 'Base Package'}) allows 0 members. Please upgrade your plan to add members.`;
  }
  return `Plan member limit reached (${quota.active_users}/${max} active). Deactivate an active member or upgrade your plan.`;
};

const applyToggleToQuota = (
  prev: MemberQuotaInfo | null,
  isNowActive: boolean
): MemberQuotaInfo | null => {
  if (!prev) return prev;
  const max = Number(prev.max_users) || 0;
  const activeUsers = isNowActive ? prev.active_users + 1 : Math.max(0, prev.active_users - 1);
  const locked = activeUsers >= max;
  return {
    ...prev,
    active_users: activeUsers,
    remaining_users: Math.max(0, max - activeUsers),
    can_add_more: !locked,
    is_locked: locked,
    quota_message: locked ? '' : prev.quota_message,
  };
};

const formatStorageMb = (mb: number | null | undefined): string => {
  const n = Number(mb) || 0;
  if (n >= 1024) return `${(n / 1024).toFixed(2)} GB`;
  return `${Math.round(n)} MB`;
};

const parseMembersPayload = (res: any) => {
  const msgObj = res?.message && typeof res.message === 'object' ? res.message : null;
  const dataObj =
    res?.data && typeof res.data === 'object' && !Array.isArray(res.data) ? res.data : null;
  const container = msgObj || dataObj || res || {};

  const rawMembers: IndustryMember[] = Array.isArray(container?.data)
    ? container.data
    : Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.message)
        ? res.message
        : Array.isArray(container)
          ? container
          : [];

  return {
    rawMembers,
    quota: container?.quota || res?.quota || null,
    loggedInMemberType: container?.logged_in_member_type || res?.logged_in_member_type || null,
  };
};

export const CollegeSettingsScreen = () => {
  const { userName } = useAuth();
  const navigation = useNavigation<any>();

  const [collegeName, setCollegeName] = useState<string>('');
  const [members, setMembers] = useState<IndustryMember[]>([]);
  const [quota, setQuota] = useState<MemberQuotaInfo | null>(null);
  const [storageQuota, setStorageQuota] = useState<StorageQuotaStatus | null>(null);
  const [loggedInMemberType, setLoggedInMemberType] = useState<string>('Member');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingEmail, setTogglingEmail] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('All');

  // Form Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<MemberFormState>({ ...INITIAL_FORM });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Designation Modal
  const [designations, setDesignations] = useState<string[]>([]);
  const [designationModalOpen, setDesignationModalOpen] = useState(false);
  const [designationSearch, setDesignationSearch] = useState('');
  const [loadingDesignations, setLoadingDesignations] = useState(false);

  const resolveCollegeAndFetch = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const storedEmail = await AsyncStorage.getItem('userEmail');
      const lookupKey = storedEmail || userName || '';

      let primaryOrg = collegeName;
      let secondaryOrg = '';

      if (!primaryOrg && userName) {
        try {
          const cached = await AsyncStorage.getItem(`collegeDashboardCache_${userName}`);
          if (cached) {
            const parsed = JSON.parse(cached);
            const cData = parsed?.collegeData;
            if (cData) {
              primaryOrg = cData.college_name || cData.name || '';
              secondaryOrg = cData.name || '';
            }
          }
        } catch {
          // ignore cache parse errors
        }
      }

      if (!primaryOrg && lookupKey) {
        try {
          const res = await getCollegeDetails(lookupKey);
          const data = res?.data || res?.message?.data || res?.message;
          if (data && typeof data === 'object') {
            primaryOrg = data.college_name || data.name || '';
            secondaryOrg = data.name || '';
          }
        } catch (err) {
          console.warn('Could not load college details in settings:', err);
        }
      }

      const effectiveOrg = primaryOrg || secondaryOrg || lookupKey;
      if (effectiveOrg) {
        setCollegeName(effectiveOrg);
      }

      const [membersRes, storageRes] = await Promise.all([
        effectiveOrg ? getIndustryMembers(effectiveOrg, 'College') : Promise.resolve(null),
        getStorageQuotaStatus(),
      ]);

      if (storageRes) {
        setStorageQuota(storageRes);
        if (!effectiveOrg && storageRes.org_name) {
          setCollegeName(storageRes.org_name);
        }
      }

      let parsed = parseMembersPayload(membersRes);
      if (
        parsed.rawMembers.length === 0 &&
        secondaryOrg &&
        secondaryOrg !== effectiveOrg
      ) {
        const retryRes = await getIndustryMembers(secondaryOrg, 'College');
        const retryParsed = parseMembersPayload(retryRes);
        if (retryParsed.rawMembers.length > 0 || retryParsed.quota) {
          parsed = retryParsed;
          setCollegeName(secondaryOrg);
        }
      }

      if (
        parsed.rawMembers.length === 0 &&
        storageRes?.org_name &&
        storageRes.org_name !== effectiveOrg &&
        storageRes.org_name !== secondaryOrg
      ) {
        const storageRetryRes = await getIndustryMembers(storageRes.org_name, 'College');
        const storageRetryParsed = parseMembersPayload(storageRetryRes);
        if (storageRetryParsed.rawMembers.length > 0 || storageRetryParsed.quota) {
          parsed = storageRetryParsed;
          setCollegeName(storageRes.org_name);
        }
      }

      setMembers(parsed.rawMembers);
      if (parsed.quota) {
        setQuota(parsed.quota);
      }

      if (parsed.loggedInMemberType) {
        setLoggedInMemberType(parsed.loggedInMemberType);
      } else if (lookupKey) {
        const emailLower = lookupKey.toLowerCase().trim();
        const found = parsed.rawMembers.find(
          (m: IndustryMember) =>
            (m.member_user || m.email || m.user || '').toLowerCase().trim() === emailLower
        );
        if (found?.member_type) {
          setLoggedInMemberType(found.member_type);
        }
      }
    } catch (err: any) {
      console.error('Error loading college members:', err);
      Alert.alert('Error', err?.message || 'Failed to load college settings & members.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userName, collegeName]);

  const loadDesignations = useCallback(async () => {
    try {
      setLoadingDesignations(true);
      const all: string[] = [];
      let page = 1;
      let hasMore = true;
      while (hasMore && page <= 5) {
        const res = await getMasterData('Designation', { page, page_size: 50 });
        const items = res?.data || [];
        if (Array.isArray(items) && items.length > 0) {
          items.forEach((item: any) => {
            const name = typeof item === 'string' ? item : item?.name;
            if (name && !all.includes(name)) all.push(name);
          });
          hasMore = res?.pagination?.has_next === true;
          page++;
        } else {
          hasMore = false;
        }
      }
      all.sort((a, b) => a.localeCompare(b));
      setDesignations(all);
    } catch (err) {
      console.error('Failed to load designations:', err);
    } finally {
      setLoadingDesignations(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      resolveCollegeAndFetch(false);
    }, [resolveCollegeAndFetch])
  );

  useEffect(() => {
    loadDesignations();
  }, [loadDesignations]);

  const counts = useMemo(() => {
    const total = members.length;
    const owners = members.filter((m) => (m.member_type || '').toLowerCase() === 'owner').length;
    const admins = members.filter((m) => (m.member_type || '').toLowerCase() === 'admin').length;
    const instructors = members.filter((m) => (m.member_type || '').toLowerCase() === 'instructor').length;
    const regular = members.filter((m) => (m.member_type || '').toLowerCase() === 'member').length;
    return { total, owners, admins, instructors, regular };
  }, [members]);

  const filteredMembers = useMemo(() => {
    return members.filter((member) => {
      if (selectedRoleFilter !== 'All') {
        const type = (member.member_type || '').toLowerCase();
        if (type !== selectedRoleFilter.toLowerCase()) return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const fullName = `${member.salutation || ''} ${member.first_name || ''} ${member.last_name || ''}`.toLowerCase();
      const email = (member.member_user || member.email || member.user || '').toLowerCase();
      const designation = (member.designation || '').toLowerCase();
      const phone = (member.contact_no || '').toLowerCase();
      return fullName.includes(q) || email.includes(q) || designation.includes(q) || phone.includes(q);
    });
  }, [members, searchQuery, selectedRoleFilter]);

  const filteredDesignations = useMemo(() => {
    if (!designationSearch.trim()) return designations;
    const q = designationSearch.toLowerCase().trim();
    return designations.filter((d) => d.toLowerCase().includes(q));
  }, [designations, designationSearch]);

  const canManage =
    loggedInMemberType.toLowerCase() === 'owner' ||
    loggedInMemberType.toLowerCase() === 'admin';

  const openAddModal = () => {
    if (isQuotaBlocked(quota)) {
      Alert.alert('Plan Limit Reached', getQuotaMessage(quota));
      return;
    }
    setFormData({ ...INITIAL_FORM });
    setDesignationSearch('');
    setShowPassword(false);
    setIsEditing(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (member: IndustryMember) => {
    if ((member.member_type || '').toLowerCase() === 'owner') return;
    setFormData({
      row_id: member.row_id ?? null,
      salutation: member.salutation || 'Mr',
      first_name: member.first_name || '',
      last_name: member.last_name || '',
      designation: member.designation || '',
      email: member.member_user || member.email || member.user || '',
      contact_no: member.contact_no || '',
      member_type: member.member_type || 'Member',
      password: '',
    });
    setDesignationSearch(member.designation || '');
    setShowPassword(false);
    setIsEditing(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveMember = async () => {
    setFormError(null);
    const firstNameTrimmed = formData.first_name.trim();
    const emailTrimmed = formData.email.trim();
    const designationTrimmed = formData.designation.trim();

    if (!firstNameTrimmed) {
      setFormError('First name is required.');
      return;
    }
    if (!emailTrimmed || !emailTrimmed.includes('@')) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (!designationTrimmed) {
      setFormError('Designation is required.');
      return;
    }
    if (!isEditing && (!formData.password || formData.password.trim().length < 6)) {
      setFormError('Password is required for new members (minimum 6 characters).');
      return;
    }
    if (isEditing && formData.password && formData.password.trim().length < 6) {
      setFormError('Password must be at least 6 characters if you want to update it.');
      return;
    }

    setSubmitting(true);
    try {
      try {
        await createDesignation(designationTrimmed);
        setDesignations((prev) =>
          prev.some((d) => d.toLowerCase() === designationTrimmed.toLowerCase())
            ? prev
            : [...prev, designationTrimmed].sort((a, b) => a.localeCompare(b))
        );
      } catch {
        // Non-fatal if designation already exists
      }

      const payload: any = {
        user_type: 'College' as const,
        member_user: emailTrimmed,
        first_name: firstNameTrimmed,
        last_name: formData.last_name.trim() || null,
        salutation: formData.salutation || null,
        designation: designationTrimmed,
        contact_no: formData.contact_no.trim() || null,
        member_type: formData.member_type || 'Member',
        name: collegeName || userName,
        ...(formData.row_id != null ? { row_id: formData.row_id } : {}),
        ...(formData.password && formData.password.trim()
          ? {
              password: formData.password.trim(),
              user_password: formData.password.trim(),
              new_password: formData.password.trim(),
            }
          : {}),
      };

      if (isEditing) {
        await updateIndustryMember(payload);
        Alert.alert('Success', `Updated member "${firstNameTrimmed}" successfully.`);
      } else {
        await addIndustryMember(payload);
        Alert.alert('Success', `Added member "${firstNameTrimmed}" successfully.`);
      }

      setIsModalOpen(false);
      await resolveCollegeAndFetch(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to save member details.';
      setFormError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (member: IndustryMember) => {
    const email = member.member_user || member.email || member.user || '';
    if (!email || member.is_owner || (member.member_type || '').toLowerCase() === 'owner') return;

    const currentActive = member.is_active ?? member.enabled === 1;
    const targetStatus = !currentActive;

    if (targetStatus && isQuotaBlocked(quota)) {
      Alert.alert('Plan Limit Reached', getQuotaMessage(quota));
      return;
    }

    try {
      setTogglingEmail(email);
      const res = await toggleMemberStatus({
        user_type: 'College',
        name: collegeName || userName || '',
        member_email: email,
        row_id: member.row_id,
        target_status: targetStatus,
      });

      const isNowActive = res?.is_active ?? targetStatus;
      setMembers((prev) =>
        prev.map((m) => {
          const mEmail = m.member_user || m.email || m.user || '';
          if (mEmail.toLowerCase() === email.toLowerCase()) {
            return { ...m, is_active: isNowActive, enabled: isNowActive ? 1 : 0 };
          }
          return m;
        })
      );
      setQuota((prev) => applyToggleToQuota(prev, isNowActive));
      Alert.alert(
        'Status Updated',
        isNowActive
          ? `${email} activated successfully.`
          : `${email} deactivated. 1 quota slot freed up.`
      );
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update member status.');
      resolveCollegeAndFetch(true);
    } finally {
      setTogglingEmail(null);
    }
  };

  const handleDeleteMember = (member: IndustryMember) => {
    if (member.row_id == null) {
      Alert.alert('Error', 'Cannot remove member: missing row ID.');
      return;
    }
    const email = member.member_user || member.email || member.user || '';
    const display = `${member.first_name || ''} ${member.last_name || ''}`.trim() || email;

    Alert.alert(
      'Remove Member',
      `Are you sure you want to remove "${display}" from ${collegeName || 'your college'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeIndustryMember({
                user_type: 'College',
                name: collegeName || userName || '',
                row_id: member.row_id,
                member_user: email,
              });
              Alert.alert('Removed', `Removed "${display}" from your team.`);
              await resolveCollegeAndFetch(true);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to remove member.');
            }
          },
        },
      ]
    );
  };

  const handleCopy = (value: string, label: string) => {
    Clipboard.setString(value);
    Alert.alert('Copied', `${label} copied to clipboard.`);
  };

  const getInitials = (first?: string | null, last?: string | null) => {
    const f = (first || '').trim().charAt(0).toUpperCase();
    const l = (last || '').trim().charAt(0).toUpperCase();
    const fallback = (first || '').length > 1 ? (first || '').charAt(1).toUpperCase() : '';
    return (f || 'U') + (l || fallback);
  };

  const getRoleStyle = (type: string = 'Member') => {
    switch (type.toLowerCase()) {
      case 'owner':
        return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309', avatarBg: '#059669' };
      case 'admin':
        return { bg: '#EEF2FF', border: '#C7D2FE', text: '#4338CA', avatarBg: '#2563EB' };
      case 'instructor':
        return { bg: '#ECFDF5', border: '#A7F3D0', text: '#047857', avatarBg: '#10B981' };
      default:
        return { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8', avatarBg: '#2563EB' };
    }
  };

  const renderStorageQuotaBanner = () => {
    if (!storageQuota?.is_restricted) return null;
    const quotaGb = storageQuota.quota_gb ?? 0;
    const percent = Math.max(0, Math.min(100, Number(storageQuota.percent_used) || 0));
    const isLocked = !storageQuota.can_upload || quotaGb <= 0 || percent >= 100;
    const isWarning = !isLocked && percent >= 80;

    const boxStyle = isLocked
      ? styles.storageBannerLocked
      : isWarning
        ? styles.storageBannerWarning
        : styles.storageBannerOk;
    const titleColor = isLocked ? '#991B1B' : isWarning ? '#92400E' : '#0F172A';
    const bannerTitle =
      quotaGb <= 0
        ? '0 GB Storage Quota — File uploads and course creation are locked'
        : isLocked
          ? 'Storage Quota Full'
          : isWarning
            ? 'Storage Almost Full'
            : 'File Storage Usage';
    const bannerSub =
      quotaGb <= 0
        ? 'Your current plan does not include file storage.'
        : `${formatStorageMb(storageQuota.used_mb)} of ${quotaGb} GB used${
            storageQuota.remaining_mb !== null
              ? ` · ${formatStorageMb(storageQuota.remaining_mb)} remaining`
              : ''
          }`;

    return (
      <View style={[styles.storageBanner, boxStyle]}>
        <View style={styles.storageTopRow}>
          <View style={styles.storageIconWrap}>
            {isLocked ? (
              <Lock size={16} color="#DC2626" />
            ) : isWarning ? (
              <AlertTriangle size={16} color="#D97706" />
            ) : (
              <HardDrive size={16} color="#475569" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.storageTitle, { color: titleColor }]}>{bannerTitle}</Text>
            <Text style={styles.storageSub}>
              {bannerSub}
              {storageQuota.org_name ? ` · ${storageQuota.org_name}` : ''}
            </Text>
          </View>
        </View>
        {(isLocked || isWarning) && (
          <TouchableOpacity
            style={[styles.storageUpgradeBtn, isWarning && { backgroundColor: '#D97706' }]}
            onPress={() => navigation.navigate('Plans')}
          >
            <Text style={styles.upgradeBtnText}>Upgrade Plan</Text>
            <ArrowRight size={13} color="#FFF" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const roleFilterList = ['All', 'Admin', 'Instructor', 'Member', ...(counts.owners > 0 ? ['Owner'] : [])];
  const memberQuotaMax = Number(quota?.max_users) || 0;
  const quotaBlocked = isQuotaBlocked(quota);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => resolveCollegeAndFetch(true)}
            colors={['#10B981']}
          />
        }
      >
        {/* Top Storage Quota Banner (matches Web) */}
        {renderStorageQuotaBanner()}

        {/* College Settings Title & Subtab Pill */}
        <Animated.View entering={FadeInUp.delay(40)} style={styles.settingsHeaderCard}>
          <View style={styles.settingsHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle}>College Settings</Text>
              <Text style={styles.pageSub}>
                Manage your institution staff, instructor permissions, and college administrators.
              </Text>
            </View>
            <View style={styles.subtabPill}>
              <Users size={13} color="#2563EB" />
              <Text style={styles.subtabPillText}>Staff &amp; Members</Text>
            </View>
          </View>
        </Animated.View>

        {/* Workspace & College Members Header */}
        <View style={styles.sectionHeaderBlock}>
          <View style={styles.workspaceMetaRow}>
            {!!collegeName && (
              <View style={styles.collegePill}>
                <Building2 size={12} color="#2563EB" />
                <Text style={styles.collegePillText} numberOfLines={1}>{collegeName}</Text>
              </View>
            )}
            <View style={styles.metaChip}>
              <Shield size={12} color="#64748B" />
              <Text style={styles.metaChipText}>Your Role: {loggedInMemberType}</Text>
            </View>
          </View>

          <View style={styles.membersTitleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>College Members &amp; Faculty</Text>
              <Text style={styles.subtitle}>
                Manage your college&apos;s staff, faculty, and admin team.
              </Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.refreshBtn}
                onPress={() => resolveCollegeAndFetch(true)}
                disabled={refreshing || loading}
              >
                <RefreshCw size={16} color="#475569" />
              </TouchableOpacity>
              {canManage && (
                <TouchableOpacity
                  style={[styles.addBtn, quotaBlocked && styles.addBtnDisabled]}
                  onPress={openAddModal}
                >
                  <UserPlus size={15} color="#FFF" />
                  <Text style={styles.addBtnText}>Add Member</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Summary Stats (matches Web 4 cards + subtitles) */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={styles.statCardTop}>
              <Text style={styles.statLabel}>TOTAL STAFF</Text>
              <Users size={15} color="#475569" />
            </View>
            <Text style={styles.statValue}>{counts.total}</Text>
            <Text style={styles.statSub} numberOfLines={1}>
              {counts.owners > 0 ? `${counts.owners} Owner · ` : ''}Enrolled
            </Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statCardTop}>
              <Text style={[styles.statLabel, { color: '#4338CA' }]}>ADMINS</Text>
              <ShieldCheck size={15} color="#4F46E5" />
            </View>
            <Text style={styles.statValue}>{counts.admins}</Text>
            <Text style={styles.statSub} numberOfLines={1}>Administrators</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statCardTop}>
              <Text style={[styles.statLabel, { color: '#047857' }]}>INSTRUCTORS</Text>
              <GraduationCap size={15} color="#059669" />
            </View>
            <Text style={styles.statValue}>{counts.instructors}</Text>
            <Text style={styles.statSub} numberOfLines={1}>Faculty &amp; LMS</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statCardTop}>
              <Text style={[styles.statLabel, { color: '#1D4ED8' }]}>MEMBERS</Text>
              <UserCheck size={15} color="#2563EB" />
            </View>
            <Text style={styles.statValue}>{counts.regular}</Text>
            <Text style={styles.statSub} numberOfLines={1}>Coordinators</Text>
          </View>
        </View>

        {/* Plan Member Quota Banner (matches Web) */}
        {quota && (
          <View style={[styles.quotaBanner, quotaBlocked && styles.quotaBannerBlocked]}>
            <View style={styles.quotaTopRow}>
              <View style={[styles.quotaIconBox, quotaBlocked && { backgroundColor: '#FEF3C7' }]}>
                {quotaBlocked ? (
                  <Lock size={16} color="#B45309" />
                ) : (
                  <Users size={16} color="#2563EB" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.quotaTitleRow}>
                  <Text style={styles.quotaTitle}>
                    {quota.active_package || 'Current Plan'}
                  </Text>
                  {quotaBlocked && (
                    <View style={styles.quotaBadge}>
                      <Text style={styles.quotaBadgeText}>
                        {memberQuotaMax <= 0 ? 'No Member Slots' : 'Quota Full'}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.quotaSub}>
                  {memberQuotaMax > 0
                    ? `${quota.active_users} / ${memberQuotaMax} active members`
                    : '0 members allowed on your plan'}
                </Text>
              </View>
            </View>

            {quotaBlocked && (
              <Text style={styles.quotaWarnText}>
                {canManage
                  ? getQuotaMessage(quota)
                  : 'Member slots are currently full. Ask your college owner or admin to upgrade.'}
              </Text>
            )}

            {memberQuotaMax > 0 && (
              <View style={styles.quotaBarBg}>
                <View
                  style={[
                    styles.quotaBarFill,
                    {
                      width: `${Math.min(100, (quota.active_users / memberQuotaMax) * 100)}%`,
                      backgroundColor: quotaBlocked ? '#D97706' : '#2563EB',
                    },
                  ]}
                />
              </View>
            )}

            {canManage && quotaBlocked && (
              <TouchableOpacity
                style={styles.upgradeBtn}
                onPress={() => navigation.navigate('Plans')}
              >
                <Text style={styles.upgradeBtnText}>Upgrade Plan</Text>
                <ArrowRight size={13} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Search & Role Filters */}
        <View style={styles.filterSection}>
          <View style={styles.searchBox}>
            <Search size={16} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, email, designation or phone..."
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
            {roleFilterList.map((role) => {
              const active = selectedRoleFilter.toLowerCase() === role.toLowerCase();
              const count =
                role === 'All'
                  ? counts.total
                  : role === 'Owner'
                    ? counts.owners
                    : role === 'Admin'
                      ? counts.admins
                      : role === 'Instructor'
                        ? counts.instructors
                        : counts.regular;
              return (
                <TouchableOpacity
                  key={role}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setSelectedRoleFilter(role)}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {role === 'All' ? 'All Roles' : role} {count}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Members List */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#10B981" />
            <Text style={styles.loadingText}>Loading college members...</Text>
          </View>
        ) : filteredMembers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Users size={34} color="#94A3B8" />
            <Text style={styles.emptyTitle}>
              {searchQuery || selectedRoleFilter !== 'All'
                ? 'No matching members found'
                : 'No team members yet'}
            </Text>
            <Text style={styles.emptySub}>
              {searchQuery || selectedRoleFilter !== 'All'
                ? 'Try adjusting your search or role filter.'
                : 'Add faculty, instructors, or coordinators to manage your college workspace.'}
            </Text>
            {canManage && !searchQuery && selectedRoleFilter === 'All' && (
              <TouchableOpacity style={styles.emptyAddBtn} onPress={openAddModal}>
                <UserPlus size={14} color="#FFF" />
                <Text style={styles.emptyAddBtnText}>Add First Member</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredMembers.map((member, index) => {
              const isOwner = (member.member_type || '').toLowerCase() === 'owner';
              const fullName = `${member.salutation ? member.salutation + ' ' : ''}${member.first_name || ''} ${member.last_name || ''}`.trim();
              const userEmail = member.member_user || member.email || member.user || '';
              const isActive = member.is_active ?? member.enabled === 1;
              const roleStyle = getRoleStyle(member.member_type || 'Member');

              return (
                <View key={member.row_id ?? index} style={styles.memberCard}>
                  <View style={styles.memberTopRow}>
                    <View style={[styles.avatar, { backgroundColor: roleStyle.avatarBg }]}>
                      <Text style={styles.avatarText}>
                        {getInitials(member.first_name, member.last_name)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.memberNameRow}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {fullName || userEmail}
                        </Text>
                        {isOwner && <Crown size={14} color="#D97706" />}
                      </View>
                      <TouchableOpacity
                        style={styles.copyRow}
                        onPress={() => handleCopy(userEmail, 'Email')}
                      >
                        <Text style={styles.memberEmail} numberOfLines={1}>{userEmail}</Text>
                        <Copy size={11} color="#94A3B8" />
                      </TouchableOpacity>
                    </View>
                    <View
                      style={[
                        styles.rolePill,
                        { backgroundColor: roleStyle.bg, borderColor: roleStyle.border },
                      ]}
                    >
                      <Text style={[styles.rolePillText, { color: roleStyle.text }]}>
                        {member.member_type || 'Member'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.memberMetaBox}>
                    <View style={styles.memberMetaLine}>
                      <Briefcase size={13} color="#64748B" />
                      <Text style={styles.memberMetaText}>
                        {member.designation || 'Staff Member'}
                      </Text>
                    </View>
                    <View style={styles.memberMetaLine}>
                      <Phone size={13} color="#64748B" />
                      {member.contact_no ? (
                        <TouchableOpacity
                          style={styles.copyRow}
                          onPress={() => handleCopy(String(member.contact_no), 'Phone')}
                        >
                          <Text style={styles.memberMetaText}>{member.contact_no}</Text>
                          <Copy size={11} color="#94A3B8" />
                        </TouchableOpacity>
                      ) : (
                        <Text style={[styles.memberMetaText, { color: '#94A3B8', fontStyle: 'italic' }]}>
                          No phone provided
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.memberFooter}>
                    <View style={styles.statusRow}>
                      <Text style={styles.statusLabel}>Status:</Text>
                      {isOwner ? (
                        <View style={styles.alwaysActivePill}>
                          <View style={styles.greenDot} />
                          <Text style={styles.alwaysActiveText}>Always Active</Text>
                        </View>
                      ) : (
                        <View style={styles.switchWrap}>
                          <Switch
                            value={Boolean(isActive)}
                            disabled={
                              !canManage ||
                              togglingEmail === userEmail ||
                              (!isActive && quotaBlocked)
                            }
                            onValueChange={() => handleToggleStatus(member)}
                            trackColor={{ false: '#CBD5E1', true: '#10B981' }}
                            thumbColor="#FFF"
                          />
                          <Text style={styles.statusText}>
                            {isActive ? 'Active' : 'Inactive'}
                          </Text>
                        </View>
                      )}
                    </View>

                    {canManage && !isOwner && (
                      <View style={styles.memberActions}>
                        <TouchableOpacity
                          style={styles.actionEditBtn}
                          onPress={() => openEditModal(member)}
                        >
                          <Edit2 size={13} color="#334155" />
                          <Text style={styles.actionEditText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionDeleteBtn}
                          onPress={() => handleDeleteMember(member)}
                        >
                          <Trash2 size={13} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Member Modal */}
      <Modal
        visible={isModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => !submitting && setIsModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {isEditing ? 'Edit Team Member' : 'Add Team Member'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {isEditing
                    ? 'Update staff details & access role'
                    : 'Grant college dashboard access to a staff member'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => !submitting && setIsModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              {!!formError && (
                <View style={styles.errorBanner}>
                  <AlertCircle size={16} color="#DC2626" />
                  <Text style={styles.errorBannerText}>{formError}</Text>
                </View>
              )}

              {/* Title / Salutation */}
              <Text style={styles.fieldLabel}>Title</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {SALUTATIONS.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.choiceChip, formData.salutation === s && styles.choiceChipActive]}
                    onPress={() => setFormData({ ...formData, salutation: s })}
                  >
                    <Text style={[styles.choiceChipText, formData.salutation === s && styles.choiceChipTextActive]}>
                      {s}.
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* First & Last Name */}
              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>First Name *</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.first_name}
                    onChangeText={(t) => setFormData({ ...formData, first_name: t })}
                    placeholder="e.g. Priya"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Last Name</Text>
                  <TextInput
                    style={styles.input}
                    value={formData.last_name}
                    onChangeText={(t) => setFormData({ ...formData, last_name: t })}
                    placeholder="e.g. Sharma"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* Work Email */}
              <Text style={styles.fieldLabel}>Work Email *</Text>
              <View style={styles.inputIconWrap}>
                <Mail size={16} color="#94A3B8" />
                <TextInput
                  style={styles.inputInner}
                  value={formData.email}
                  onChangeText={(t) => setFormData({ ...formData, email: t })}
                  placeholder="staff@college.edu.in"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              {/* Password */}
              <Text style={styles.fieldLabel}>
                Password {isEditing ? '(Optional - leave blank to keep)' : '* (Min 6 chars)'}
              </Text>
              <View style={styles.inputIconWrap}>
                <Lock size={16} color="#94A3B8" />
                <TextInput
                  style={styles.inputInner}
                  value={formData.password}
                  onChangeText={(t) => setFormData({ ...formData, password: t })}
                  placeholder={isEditing ? 'New password...' : 'Enter password...'}
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={16} color="#64748B" /> : <Eye size={16} color="#64748B" />}
                </TouchableOpacity>
              </View>

              {/* Designation */}
              <Text style={styles.fieldLabel}>Designation *</Text>
              <TouchableOpacity
                style={styles.selectTrigger}
                onPress={() => setDesignationModalOpen(true)}
              >
                <Text style={[styles.selectText, !formData.designation && { color: '#94A3B8' }]}>
                  {formData.designation || 'Select or create designation'}
                </Text>
                <ChevronDown size={16} color="#64748B" />
              </TouchableOpacity>

              {/* Contact Number */}
              <Text style={styles.fieldLabel}>Contact Number</Text>
              <View style={styles.inputIconWrap}>
                <Phone size={16} color="#94A3B8" />
                <TextInput
                  style={styles.inputInner}
                  value={formData.contact_no}
                  onChangeText={(t) => setFormData({ ...formData, contact_no: t })}
                  placeholder="e.g. +91 9876543210"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                />
              </View>

              {/* Member Type */}
              <Text style={styles.fieldLabel}>Member Role *</Text>
              <View style={styles.chipRow}>
                {MEMBER_TYPES.map((roleOpt) => {
                  const selected = formData.member_type === roleOpt;
                  return (
                    <TouchableOpacity
                      key={roleOpt}
                      style={[styles.choiceChip, selected && styles.choiceChipActive, { flex: 1, alignItems: 'center' }]}
                      onPress={() => setFormData({ ...formData, member_type: roleOpt })}
                    >
                      <Text style={[styles.choiceChipText, selected && styles.choiceChipTextActive]}>
                        {roleOpt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ height: 24 }} />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={submitting}
                onPress={() => setIsModalOpen(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, submitting && { opacity: 0.7 }]}
                disabled={submitting}
                onPress={handleSaveMember}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {isEditing ? 'Update Member' : 'Add Member'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Designation Picker Modal */}
      <Modal
        visible={designationModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDesignationModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { height: '75%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Designation</Text>
              <TouchableOpacity onPress={() => setDesignationModalOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchBox}>
              <Search size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                value={designationSearch}
                onChangeText={setDesignationSearch}
                placeholder="Search or type new designation..."
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
              />
              {designationSearch.length > 0 && (
                <TouchableOpacity onPress={() => setDesignationSearch('')}>
                  <X size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {!!designationSearch.trim() &&
              !designations.some((d) => d.toLowerCase() === designationSearch.trim().toLowerCase()) && (
                <TouchableOpacity
                  style={styles.customAddRow}
                  onPress={() => {
                    const customVal = designationSearch.trim();
                    setFormData({ ...formData, designation: customVal });
                    setDesignationModalOpen(false);
                  }}
                >
                  <Plus size={16} color="#059669" />
                  <Text style={styles.customAddText}>Use &quot;{designationSearch.trim()}&quot;</Text>
                </TouchableOpacity>
              )}

            {loadingDesignations ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#10B981" />
              </View>
            ) : (
              <FlatList
                data={filteredDesignations}
                keyExtractor={(item) => item}
                ListEmptyComponent={
                  <View style={styles.centerBox}>
                    <Text style={styles.emptySub}>No designations found. Type above to create one.</Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const selected = formData.designation === item;
                  return (
                    <TouchableOpacity
                      style={[styles.optionItem, selected && styles.optionItemSelected]}
                      onPress={() => {
                        setFormData({ ...formData, designation: item });
                        setDesignationModalOpen(false);
                      }}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{item}</Text>
                      {selected && <Check size={16} color="#10B981" />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 110, gap: 14 },

  storageBanner: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  storageBannerLocked: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  storageBannerWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  storageBannerOk: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  storageTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  storageIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storageTitle: { fontSize: 13, fontWeight: '800' },
  storageSub: { fontSize: 11, color: '#475569', marginTop: 2, fontWeight: '500' },
  storageUpgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#DC2626',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },

  settingsHeaderCard: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  settingsHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  pageTitle: { fontSize: 22, fontWeight: '900', color: '#0F172A', fontFamily: typography.fontFamily.display },
  pageSub: { fontSize: 12, color: '#64748B', marginTop: 3, lineHeight: 17 },
  subtabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  subtabPillText: { fontSize: 11, fontWeight: '800', color: '#0F172A' },

  sectionHeaderBlock: { gap: 10 },
  workspaceMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  collegePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  collegePillText: { fontSize: 11, fontWeight: '800', color: '#1D4ED8', maxWidth: 210 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  metaChipText: { fontSize: 11, fontWeight: '700', color: '#334155' },

  membersTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A', fontFamily: typography.fontFamily.display },
  subtitle: { fontSize: 12, color: '#64748B', fontWeight: '500', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  refreshBtn: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnDisabled: { backgroundColor: '#94A3B8' },
  addBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: {
    width: '48.8%',
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  statCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statValue: { fontSize: 20, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  statLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.4 },
  statSub: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },

  quotaBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  quotaBannerBlocked: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  quotaTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quotaIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quotaTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  quotaTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  quotaBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  quotaBadgeText: { fontSize: 10, fontWeight: '800', color: '#92400E' },
  quotaSub: { fontSize: 11, fontWeight: '600', color: '#475569', marginTop: 2 },
  quotaWarnText: { fontSize: 11, fontWeight: '600', color: '#92400E', lineHeight: 16 },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#D97706',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  upgradeBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  quotaBarBg: { height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' },
  quotaBarFill: { height: '100%', borderRadius: 3 },

  filterSection: { gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 0 },
  filterChipsRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterChipActive: { backgroundColor: '#0F172A' },
  filterChipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFF' },

  centerBox: { paddingVertical: 40, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B', fontWeight: '600' },

  emptyCard: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 6,
  },
  emptyAddBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },

  memberCard: {
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  memberTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  memberNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  memberName: { fontSize: 14, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  memberEmail: { fontSize: 11, color: '#64748B', fontWeight: '500', flexShrink: 1 },
  rolePill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  rolePillText: { fontSize: 10, fontWeight: '800' },

  memberMetaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  memberMetaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  memberMetaText: { fontSize: 12, color: '#334155', fontWeight: '600' },

  memberFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusLabel: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  alwaysActivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  alwaysActiveText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  switchWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 12, fontWeight: '700', color: '#334155' },

  memberActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionEditText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  actionDeleteBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  modalCloseBtn: { padding: 6, backgroundColor: '#F8FAFC', borderRadius: 20 },
  modalBody: { padding: 18 },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorBannerText: { flex: 1, fontSize: 12, color: '#B91C1C', fontWeight: '600' },

  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 10 },
  twoColRow: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
    fontSize: 13,
    color: '#0F172A',
  },
  inputIconWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  inputInner: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 0 },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  selectText: { fontSize: 13, color: '#0F172A', fontWeight: '500' },

  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  choiceChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  choiceChipActive: { backgroundColor: '#10B981', borderColor: '#10B981' },
  choiceChipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  choiceChipTextActive: { color: '#FFF' },

  cancelBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 1.4,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFF' },

  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 14,
    paddingHorizontal: 12,
    minHeight: 42,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
  },
  customAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 12,
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
  },
  customAddText: { fontSize: 13, fontWeight: '700', color: '#059669' },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optionItemSelected: { backgroundColor: '#F8FAFC' },
  optionText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  optionTextSelected: { color: '#0F172A', fontWeight: '800' },
});
