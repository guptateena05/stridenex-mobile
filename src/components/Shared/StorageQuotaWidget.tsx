import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { AlertTriangle, ArrowRight, HardDrive, Lock } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import {
  STORAGE_WARNING_PERCENT,
  StorageQuotaStatus,
  formatStorageMb,
  getCachedStorageQuota,
  isStorageLocked,
  isStorageQuotaOwner,
  loadStorageQuota,
  subscribeStorageQuota,
} from '@/services/storageQuota.services';

interface StorageQuotaWidgetProps {
  hideUpgradeButton?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const StorageQuotaWidget: React.FC<StorageQuotaWidgetProps> = ({
  hideUpgradeButton = false,
  style,
}) => {
  const { userName } = useAuth();
  const navigation = useNavigation<any>();
  const [status, setStatus] = useState<StorageQuotaStatus | null>(() => getCachedStorageQuota());
  const [currentEmail, setCurrentEmail] = useState<string>(userName || '');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('userEmail').then((stored) => {
      if (active && (stored || userName)) {
        setCurrentEmail(stored || userName || '');
      }
    });
    const unsubscribe = subscribeStorageQuota((next) => {
      if (active) setStatus(next);
    });
    loadStorageQuota().then((next) => {
      if (active && next) setStatus(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [userName]);

  useFocusEffect(
    useCallback(() => {
      void loadStorageQuota(true);
    }, [])
  );

  if (!status?.is_restricted) return null;

  const quotaGb = status.quota_gb ?? 0;
  const percent = Math.max(0, Math.min(100, Number(status.percent_used) || 0));
  const locked = isStorageLocked(status);
  const warning = !locked && percent >= STORAGE_WARNING_PERCENT;
  const isOwner = isStorageQuotaOwner(status, currentEmail);

  const boxStyle = locked
    ? styles.boxLocked
    : warning
      ? styles.boxWarning
      : styles.boxOk;
  const iconBoxStyle = locked
    ? styles.iconLocked
    : warning
      ? styles.iconWarning
      : styles.iconOk;
  const barStyle = locked
    ? styles.barLocked
    : warning
      ? styles.barWarning
      : styles.barOk;
  const titleColor = locked ? '#991B1B' : warning ? '#92400E' : '#0F172A';

  const title =
    quotaGb <= 0
      ? '0 GB Storage Quota — File uploads and course creation are locked'
      : locked
        ? 'Storage Quota Full'
        : warning
          ? 'Storage Almost Full'
          : 'File Storage Usage';

  const subtitle =
    quotaGb <= 0
      ? 'Your current plan does not include file storage.'
      : `${formatStorageMb(status.used_mb)} of ${quotaGb} GB used${
          status.remaining_mb !== null ? ` · ${formatStorageMb(status.remaining_mb)} remaining` : ''
        }`;

  const showCta = locked || warning;

  return (
    <View style={[styles.container, boxStyle, style]}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, iconBoxStyle]}>
          {locked ? (
            <Lock size={18} color="#DC2626" />
          ) : warning ? (
            <AlertTriangle size={18} color="#D97706" />
          ) : (
            <HardDrive size={18} color="#475569" />
          )}
        </View>
        <View style={styles.textBlock}>
          <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
          <Text style={styles.subtitle}>
            {subtitle}
            {status.org_name ? ` · ${status.org_name}` : ''}
          </Text>

          {quotaGb > 0 && (
            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, barStyle, { width: `${percent}%` }]} />
              </View>
              <Text style={styles.percentText}>{percent.toFixed(0)}%</Text>
            </View>
          )}

          {showCta && !isOwner && (
            <Text style={styles.adminNote}>
              Ask your organization admin{status.admin_email ? ` (${status.admin_email})` : ''} to upgrade the plan.
            </Text>
          )}
        </View>
      </View>

      {showCta && isOwner && !hideUpgradeButton && (
        <TouchableOpacity
          style={[styles.upgradeBtn, warning && styles.upgradeBtnWarning]}
          onPress={() => navigation.navigate('Plans')}
          activeOpacity={0.85}
        >
          <Text style={styles.upgradeBtnText}>Upgrade Plan</Text>
          <ArrowRight size={14} color="#FFFFFF" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
    gap: 12,
  },
  boxLocked: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  boxWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  boxOk: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLocked: { backgroundColor: '#FEE2E2' },
  iconWarning: { backgroundColor: '#FEF3C7' },
  iconOk: { backgroundColor: '#F1F5F9' },
  textBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  subtitle: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    lineHeight: 16,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  barLocked: { backgroundColor: '#EF4444' },
  barWarning: { backgroundColor: '#F59E0B' },
  barOk: { backgroundColor: '#10B981' },
  percentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    minWidth: 32,
    textAlign: 'right',
  },
  adminNote: {
    fontSize: 11,
    color: '#475569',
    marginTop: 6,
  },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  upgradeBtnWarning: {
    backgroundColor: '#D97706',
  },
  upgradeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default StorageQuotaWidget;
