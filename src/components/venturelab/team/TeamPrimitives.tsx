import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Crown, Eye, PenLine } from 'lucide-react-native';
import type {
  CollaboratorPermission,
  InvitationStatus,
  VenturePermission,
} from '@/api/team.services';

export const ROLE_SUGGESTIONS = [
  'Co-founder',
  'Product & Tech',
  'Marketing & Growth',
  'Operations',
  'Research Lead',
] as const;

export const PERMISSION_COPY: Record<CollaboratorPermission, { title: string; body: string }> = {
  Editor: {
    title: 'Editor (Read & Write)',
    body: 'Can view everything, edit Idea/BMC, create & assign tasks, and update milestones.',
  },
  Viewer: {
    title: 'Viewer (Read Only)',
    body: 'Can view all tabs and progress, but cannot create, edit, or delete.',
  },
};

export function errMsg(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

export function getInitials(name: string): string {
  return (name || '?')
    .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';
}

const AVATAR_PALETTE = ['#0F0FBD', '#FF6B00', '#059669', '#7C3AED', '#0369A1', '#E11D48'];

export function getAvatarColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

export function TeamAvatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 28 : size === 'lg' ? 44 : 36;
  const fontSize = size === 'sm' ? 10 : size === 'lg' ? 14 : 12;
  return (
    <View
      style={[
        styles.avatar,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: getAvatarColor(name),
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize }]}>{getInitials(name)}</Text>
    </View>
  );
}

export function PermissionBadge({ level }: { level: VenturePermission }) {
  if (level === 'Owner') {
    return (
      <View style={[styles.badge, styles.permOwner]}>
        <Crown size={11} color="#9A3412" />
        <Text style={[styles.badgeText, { color: '#9A3412' }]}>Owner</Text>
      </View>
    );
  }
  if (level === 'Editor') {
    return (
      <View style={[styles.badge, styles.permEditor]}>
        <PenLine size={11} color="#3730A3" />
        <Text style={[styles.badgeText, { color: '#3730A3' }]}>Editor (Read &amp; Write)</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, styles.permViewer]}>
      <Eye size={11} color="#334155" />
      <Text style={[styles.badgeText, { color: '#334155' }]}>Viewer (Read Only)</Text>
    </View>
  );
}

const STATUS_COLORS: Record<InvitationStatus | 'Active', { bg: string; border: string; text: string }> = {
  Active: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' },
  Accepted: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' },
  Invited: { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' },
  Declined: { bg: '#F1F5F9', border: '#E2E8F0', text: '#475569' },
};

export function StatusBadge({ status }: { status: InvitationStatus | 'Active' }) {
  const tone = STATUS_COLORS[status];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <Text style={[styles.badgeText, { color: tone.text }]}>{status}</Text>
    </View>
  );
}

export function RoleBadge({ role }: { role: string }) {
  if (!role) {
    return <Text style={styles.emptyRoleText}>—</Text>;
  }
  return (
    <View style={[styles.badge, styles.roleBadge]}>
      <Text style={[styles.badgeText, { color: '#334155' }]}>{role}</Text>
    </View>
  );
}

export function RoleField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>Role title</Text>
      <TextInput
        style={styles.textInput}
        value={value}
        onChangeText={onChange}
        maxLength={80}
        placeholder="e.g. Tech Lead"
        placeholderTextColor="#94A3B8"
      />
      <View style={styles.chipWrap}>
        {ROLE_SUGGESTIONS.map((r) => {
          const active = value === r;
          return (
            <TouchableOpacity
              key={r}
              style={[styles.roleChip, active && styles.roleChipActive]}
              onPress={() => onChange(r)}
              activeOpacity={0.75}
            >
              <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>{r}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export function PermissionCards({
  value,
  onChange,
}: {
  value: CollaboratorPermission;
  onChange: (v: CollaboratorPermission) => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>Permission level</Text>
      <View style={styles.permList}>
        {(['Editor', 'Viewer'] as const).map((p) => {
          const on = value === p;
          const Icon = p === 'Editor' ? PenLine : Eye;
          return (
            <TouchableOpacity
              key={p}
              style={[styles.permCard, on && styles.permCardActive]}
              onPress={() => onChange(p)}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.permIconBox,
                  { backgroundColor: p === 'Editor' ? '#E0E7FF' : '#F1F5F9' },
                ]}
              >
                <Icon size={16} color={p === 'Editor' ? '#4338CA' : '#475569'} />
              </View>
              <View style={styles.permTextWrap}>
                <Text style={styles.permTitle}>{PERMISSION_COPY[p].title}</Text>
                <Text style={styles.permBody}>{PERMISSION_COPY[p].body}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permOwner: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  permEditor: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  permViewer: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  roleBadge: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  emptyRoleText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  roleChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  roleChipActive: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  roleChipTextActive: {
    color: '#FFFFFF',
  },
  permList: {
    gap: 8,
  },
  permCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
  },
  permCardActive: {
    borderColor: '#0F0FBD',
    backgroundColor: '#EEF2FF',
  },
  permIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTextWrap: {
    flex: 1,
  },
  permTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  permBody: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
    marginTop: 2,
  },
});
