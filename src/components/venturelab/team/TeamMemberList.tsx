import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Lock, Pencil, Trash2 } from 'lucide-react-native';
import type { AssignableMember, TeamMemberRecord } from '@/api/team.services';
import { PermissionBadge, RoleBadge, StatusBadge, TeamAvatar } from './TeamPrimitives';

interface Props {
  owner: AssignableMember | null;
  members: TeamMemberRecord[];
  isOwner: boolean;
  me?: string | null;
  onEdit: (m: TeamMemberRecord) => void;
  onRemove: (m: TeamMemberRecord) => void;
}

/**
 * Mobile card-list representation matching Web TeamMemberTable.tsx phone layout.
 */
export function TeamMemberList({ owner, members, isOwner, me, onEdit, onRemove }: Props) {
  const isMe = (email: string) =>
    !!me && !!email && email.toLowerCase() === me.toLowerCase();

  return (
    <View>
      {owner && (
        <View style={[styles.row, styles.ownerRow]}>
          <View style={styles.topRow}>
            <View style={styles.identityWrap}>
              <TeamAvatar name={owner.student_name} />
              <View style={styles.identityText}>
                <View style={styles.nameRow}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {owner.student_name}
                  </Text>
                  {isMe(owner.student_email) && <Text style={styles.youTag}>(you)</Text>}
                </View>
                <Text style={styles.memberEmail} numberOfLines={1}>
                  {owner.student_email}
                </Text>
              </View>
            </View>
            <View style={styles.lockBox}>
              <Lock size={15} color="#CBD5E1" />
            </View>
          </View>

          <View style={styles.badgesRow}>
            <RoleBadge role="Owner" />
            <StatusBadge status="Active" />
            <PermissionBadge level="Owner" />
          </View>
        </View>
      )}

      {members.map((m) => (
        <View key={m.name} style={[styles.row, styles.memberBorder]}>
          <View style={styles.topRow}>
            <View style={styles.identityWrap}>
              <TeamAvatar name={m.student_name} />
              <View style={styles.identityText}>
                <View style={styles.nameRow}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {m.student_name}
                  </Text>
                  {isMe(m.student_email) && <Text style={styles.youTag}>(you)</Text>}
                </View>
                <Text style={styles.memberEmail} numberOfLines={1}>
                  {m.student_email}
                </Text>
              </View>
            </View>

            {isOwner && (
              <View style={styles.actionsWrap}>
                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => onEdit(m)}
                  accessibilityLabel={`Edit role or permission for ${m.student_name}`}
                >
                  <Pencil size={16} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => onRemove(m)}
                  accessibilityLabel={`Remove ${m.student_name}`}
                >
                  <Trash2 size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.badgesRow}>
            <RoleBadge role={m.role_title} />
            <StatusBadge status={m.invitation_status} />
            <PermissionBadge level={m.permission_level} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  ownerRow: {
    backgroundColor: '#FFF7ED',
  },
  memberBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  identityWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  youTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  memberEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  lockBox: {
    padding: 6,
  },
  actionsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconActionBtn: {
    padding: 8,
    borderRadius: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
});
