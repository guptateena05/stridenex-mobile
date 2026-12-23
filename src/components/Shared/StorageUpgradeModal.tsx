import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowRight, HardDrive, X } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import {
  StorageQuotaStatus,
  formatStorageMb,
  getCachedStorageQuota,
  isStorageQuotaOwner,
  loadStorageQuota,
  subscribeStorageQuota,
  subscribeStorageUpgrade,
} from '@/services/storageQuota.services';

interface StorageUpgradeModalProps {
  onNavigateToPlans?: () => void;
}

export const StorageUpgradeModal: React.FC<StorageUpgradeModalProps> = ({
  onNavigateToPlans,
}) => {
  const { userName } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<StorageQuotaStatus | null>(() => getCachedStorageQuota());
  const [currentEmail, setCurrentEmail] = useState<string>(userName || '');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('userEmail').then((stored) => {
      if (active && (stored || userName)) {
        setCurrentEmail(stored || userName || '');
      }
    });
    const unsubQuota = subscribeStorageQuota((s) => {
      if (active) setStatus(s);
    });
    const unsubModal = subscribeStorageUpgrade((msg) => {
      if (active) {
        setMessage(msg);
        void loadStorageQuota();
      }
    });
    return () => {
      active = false;
      unsubQuota();
      unsubModal();
    };
  }, [userName]);

  if (!message) return null;

  const close = () => setMessage(null);
  const isOwner = isStorageQuotaOwner(status, currentEmail);
  const quotaGb = status?.quota_gb ?? null;

  return (
    <Modal
      visible={Boolean(message)}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TouchableOpacity style={styles.closeBtn} onPress={close} aria-label="Close">
            <X size={20} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.iconCircle}>
            <HardDrive size={30} color="#DC2626" />
          </View>

          <Text style={styles.title}>File Storage Limit Reached</Text>
          <Text style={styles.message}>{message}</Text>

          {status?.is_restricted && quotaGb !== null && quotaGb > 0 && (
            <Text style={styles.usageText}>
              {formatStorageMb(status.used_mb)} of {quotaGb} GB used
            </Text>
          )}

          {!isOwner && (
            <Text style={styles.adminText}>
              Ask your organization admin{status?.admin_email ? ` (${status.admin_email})` : ''} to upgrade the plan.
            </Text>
          )}

          <View style={styles.actions}>
            {isOwner && onNavigateToPlans && (
              <TouchableOpacity
                style={styles.upgradeBtn}
                onPress={() => {
                  close();
                  onNavigateToPlans();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.upgradeBtnText}>Upgrade Plan</Text>
                <ArrowRight size={16} color="#FFFFFF" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.laterBtn} onPress={close}>
              <Text style={styles.laterBtnText}>{isOwner ? 'Maybe Later' : 'Close'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    padding: 6,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  usageText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 10,
  },
  adminText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 10,
  },
  actions: {
    width: '100%',
    marginTop: 18,
    gap: 8,
  },
  upgradeBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F97316',
    paddingVertical: 13,
    borderRadius: 12,
  },
  upgradeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  laterBtn: {
    width: '100%',
    paddingVertical: 10,
    alignItems: 'center',
  },
  laterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
});

export default StorageUpgradeModal;
