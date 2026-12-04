import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowRight, Eye, MailOpen, PenLine } from 'lucide-react-native';
import { toPermission } from '@/api/team.services';

/**
 * Matches Web VentureLabShell.tsx read-only status banner for Viewer collaborators.
 */
export function ReadOnlyAccessBanner() {
  return (
    <View style={styles.readOnlyBanner}>
      <Eye size={16} color="#92400E" style={{ marginTop: 1 }} />
      <Text style={styles.readOnlyText}>
        <Text style={styles.readOnlyBold}>Read-Only Access</Text> — You can view all tabs for this
        venture, but only the Owner and Editors can make changes.
      </Text>
    </View>
  );
}

/**
 * Matches Web VentureLabShell.tsx invitation banner shown on non-Team screens.
 */
export function PendingInvitesBanner({
  count,
  onPressView,
}: {
  count: number;
  onPressView: () => void;
}) {
  if (count <= 0) return null;
  return (
    <View style={styles.inviteBanner}>
      <View style={styles.inviteLeft}>
        <MailOpen size={16} color="#0F0FBD" />
        <Text style={styles.inviteText}>
          You have <Text style={styles.inviteBold}>{count}</Text> pending venture invitation
          {count === 1 ? '' : 's'}
        </Text>
      </View>
      <TouchableOpacity style={styles.inviteAction} onPress={onPressView} activeOpacity={0.75}>
        <Text style={styles.inviteActionText}>View &amp; Respond</Text>
        <ArrowRight size={14} color="#0F0FBD" />
      </TouchableOpacity>
    </View>
  );
}

/**
 * Matches Web VentureCard.tsx SharedBadge: "Shared · Editor" or "Shared · Read Only".
 */
export function SharedVentureBadge({
  myPermission,
  isShared,
}: {
  myPermission?: string | null;
  isShared?: number | boolean | null;
}) {
  const perm = toPermission(myPermission);
  const shared = !!Number(isShared) || (perm !== null && perm !== 'Owner');
  if (!shared) return null;
  const isEditor = perm === 'Editor';
  return (
    <View
      style={[
        styles.sharedBadge,
        isEditor ? styles.sharedBadgeEditor : styles.sharedBadgeViewer,
      ]}
    >
      {isEditor ? (
        <PenLine size={11} color="#3730A3" />
      ) : (
        <Eye size={11} color="#92400E" />
      )}
      <Text
        style={[
          styles.sharedBadgeText,
          { color: isEditor ? '#3730A3' : '#92400E' },
        ]}
      >
        Shared · {isEditor ? 'Editor' : 'Read Only'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 12,
    color: '#78350F',
    lineHeight: 18,
  },
  readOnlyBold: {
    fontWeight: '800',
    color: '#78350F',
  },
  inviteBanner: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 8,
  },
  inviteLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inviteText: {
    flex: 1,
    fontSize: 13,
    color: '#1E293B',
  },
  inviteBold: {
    fontWeight: '800',
    color: '#0F172A',
  },
  inviteAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 2,
  },
  inviteActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F0FBD',
  },
  sharedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  sharedBadgeEditor: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  sharedBadgeViewer: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  sharedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
