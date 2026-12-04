import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, MailOpen, X } from 'lucide-react-native';
import type { PendingInvitation } from '@/api/team.services';
import { useToast } from '@/context/ToastContext';
import {
  errMsg,
  getInitials,
  PermissionBadge,
  RoleBadge,
} from './TeamPrimitives';

interface Props {
  title?: string;
  invitations: PendingInvitation[];
  onRespond: (inv: PendingInvitation, response: 'Accepted' | 'Declined') => Promise<void>;
}

/**
 * Invitations waiting for the signed-in student (exact parity with Web PendingInvitations.tsx).
 */
export function PendingInvitationsCard({
  title = 'Pending invitations',
  invitations,
  onRespond,
}: Props) {
  const { showToast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (invitations.length === 0) return null;

  const respond = async (inv: PendingInvitation, response: 'Accepted' | 'Declined') => {
    setBusyId(inv.name);
    const label = inv.venture_name || inv.venture;
    try {
      await onRespond(inv, response);
      if (response === 'Accepted') {
        showToast(
          `You joined ${label} as ${inv.permission_level === 'Editor' ? 'an Editor' : 'a Viewer'} — it’s now your active venture`,
          'success'
        );
      } else {
        showToast(`Invitation to ${label} declined`, 'info');
      }
    } catch (e) {
      showToast(
        `Couldn’t ${response === 'Accepted' ? 'accept' : 'decline'} the invitation: ${errMsg(e)}`,
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <MailOpen size={16} color="#0F0FBD" />
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{invitations.length}</Text>
        </View>
      </View>

      {invitations.map((inv, idx) => {
        const working = busyId === inv.name;
        const ventureTitle = inv.venture_name || inv.venture;
        return (
          <View
            key={inv.name}
            style={[
              styles.itemRow,
              idx > 0 && styles.itemDivider,
              working && { opacity: 0.7 },
            ]}
          >
            <View style={styles.itemTop}>
              <View style={styles.ventureAvatar}>
                <Text style={styles.ventureAvatarText}>{getInitials(ventureTitle)}</Text>
              </View>
              <View style={styles.itemBody}>
                <Text style={styles.inviteText}>
                  <Text style={styles.boldText}>
                    {inv.owner_name || inv.owner_email || 'A founder'}
                  </Text>{' '}
                  invited you to join <Text style={styles.boldText}>{ventureTitle}</Text>
                </Text>

                <View style={styles.badgesRow}>
                  {!!inv.role_title && <RoleBadge role={inv.role_title} />}
                  <PermissionBadge level={inv.permission_level} />
                  {!!inv.industry_sector && (
                    <Text style={styles.sectorText}>{inv.industry_sector}</Text>
                  )}
                </View>

                {!!inv.tagline && (
                  <Text style={styles.taglineText} numberOfLines={1}>
                    {inv.tagline}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.btnOutline, !!busyId && styles.disabledBtn]}
                disabled={!!busyId}
                onPress={() => respond(inv, 'Declined')}
                activeOpacity={0.75}
              >
                <X size={15} color="#334155" />
                <Text style={styles.btnOutlineText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnPrimary, !!busyId && styles.disabledBtn]}
                disabled={!!busyId}
                onPress={() => respond(inv, 'Accepted')}
                activeOpacity={0.8}
              >
                {working ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Check size={15} color="#FFFFFF" />
                )}
                <Text style={styles.btnPrimaryText}>Accept</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#FFFFFF',
    marginBottom: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#EEF2FF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E7FF',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  countPill: {
    backgroundColor: '#0F0FBD',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  itemRow: {
    padding: 14,
    gap: 12,
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: '#EEF2FF',
  },
  itemTop: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  ventureAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureAvatarText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  itemBody: {
    flex: 1,
  },
  inviteText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  boldText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  sectorText: {
    fontSize: 11,
    color: '#64748B',
  },
  taglineText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  btnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  btnOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F0FBD',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  btnPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.55,
  },
});
