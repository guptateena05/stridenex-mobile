import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Save, X } from 'lucide-react-native';
import type { CollaboratorPermission, TeamMemberRecord } from '@/api/team.services';
import { PermissionCards, RoleField } from './TeamPrimitives';

interface EditMemberModalProps {
  member: TeamMemberRecord | null;
  onClose: () => void;
  onSave: (
    member: TeamMemberRecord,
    patch: { role_title?: string; permission_level?: CollaboratorPermission }
  ) => Promise<void>;
}

/**
 * Owner-only modal matching Web EditMemberModal.tsx:
 * edit collaborator's role title or Editor / Viewer permission.
 */
export function EditMemberModal({ member, onClose, onSave }: EditMemberModalProps) {
  const [role, setRole] = useState(member?.role_title ?? '');
  const [permission, setPermission] = useState<CollaboratorPermission>(
    member?.permission_level ?? 'Editor'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (member) {
      setRole(member.role_title);
      setPermission(member.permission_level);
      setBusy(false);
      setError(null);
    }
  }, [member]);

  if (!member) return null;

  const patch: { role_title?: string; permission_level?: CollaboratorPermission } = {
    ...(role.trim() !== member.role_title ? { role_title: role.trim() } : {}),
    ...(permission !== member.permission_level ? { permission_level: permission } : {}),
  };
  const changed = Object.keys(patch).length > 0;

  const handleSubmit = async () => {
    if (!role.trim()) {
      setError('The role title can’t be empty.');
      return;
    }
    if (!changed) {
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(member, patch);
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Couldn’t save the changes.'
      );
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!member} transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.title} numberOfLines={1}>
                Edit {member.student_name}
              </Text>
              {!!member.student_email && (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {member.student_email}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={() => !busy && onClose()} disabled={busy} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <RoleField value={role} onChange={setRole} />
            <PermissionCards value={permission} onChange={setPermission} />

            {permission === 'Viewer' && member.permission_level === 'Editor' && (
              <View style={styles.downgradeWarn}>
                <Text style={styles.downgradeWarnText}>
                  As a Viewer they can no longer be assigned tasks or make changes.
                </Text>
              </View>
            )}

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={busy}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, (busy || !changed) && { opacity: 0.5 }]}
              onPress={handleSubmit}
              disabled={busy || !changed}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Save size={15} color="#FFFFFF" />
              )}
              <Text style={styles.submitBtnText}>{busy ? 'Saving…' : 'Save changes'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  closeBtn: {
    padding: 4,
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  downgradeWarn: {
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  downgradeWarnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#B91C1C',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F0FBD',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
