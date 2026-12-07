import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { Search, Send, X } from 'lucide-react-native';
import {
  teamService,
  type CollaboratorPermission,
  type StudentSearchResult,
} from '@/api/team.services';
import { errMsg, PermissionCards, RoleField, TeamAvatar } from './TeamPrimitives';

export interface InviteInput {
  student: string;
  role_title: string;
  permission_level: CollaboratorPermission;
  student_name: string;
}

interface InviteMemberModalProps {
  visible: boolean;
  onClose: () => void;
  /** Lower-cased emails / student ids already on the team (excluding declined). */
  excluded: Set<string>;
  onInvite: (input: InviteInput) => Promise<void>;
}

/**
 * Owner-only modal matching Web InviteMemberModal.tsx:
 * debounced student search -> role title + chips -> Editor / Viewer access.
 */
export function InviteMemberModal({
  visible,
  onClose,
  excluded,
  onInvite,
}: InviteMemberModalProps) {
  const [student, setStudent] = useState<StudentSearchResult | null>(null);
  const [role, setRole] = useState('');
  const [permission, setPermission] = useState<CollaboratorPermission>('Editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Student search state
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentSearchResult[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      if (timer.current) clearTimeout(timer.current);
      return;
    }
    setStudent(null);
    setRole('');
    setPermission('Editor');
    setBusy(false);
    setError(null);
    setQuery('');
    setResults([]);
    setSearchState('idle');
    setSearchError(null);
    seq.current += 1;
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [visible]);

  const runSearch = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    const mine = ++seq.current;
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchState('idle');
      return;
    }
    setSearchState('loading');
    timer.current = setTimeout(() => {
      teamService.searchStudents(q).then(
        (list) => {
          if (mine !== seq.current) return;
          setResults(list);
          setSearchState('done');
        },
        (e) => {
          if (mine !== seq.current) return;
          setSearchError(errMsg(e));
          setSearchState('error');
        }
      );
    }, 300);
  };

  const isTaken = (s: StudentSearchResult) =>
    excluded.has(s.email.toLowerCase()) || excluded.has(s.name.toLowerCase());

  const pickStudent = (s: StudentSearchResult) => {
    if (isTaken(s)) return;
    setStudent(s);
    setError(null);
    runSearch('');
  };

  const handleSubmit = async () => {
    if (!student) {
      setError('Search for a student and pick them from the list.');
      return;
    }
    if (!role.trim()) {
      setError('Give them a role title, e.g. Co-founder.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onInvite({
        student: student.name,
        role_title: role.trim(),
        permission_level: permission,
        student_name: student.student_name,
      });
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const showDropdown = !student && searchState !== 'idle' && query.trim().length >= 2;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => !busy && onClose()}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.title}>Invite a collaborator</Text>
              <Text style={styles.subtitle}>
                They’ll see the invitation on their My Ventures page and get access once they accept.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => !busy && onClose()}
              disabled={busy}
              style={styles.closeBtn}
            >
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {student ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Student</Text>
                <View style={styles.selectedCard}>
                  <TeamAvatar name={student.student_name} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedName} numberOfLines={1}>
                      {student.student_name}
                    </Text>
                    <Text style={styles.selectedEmail} numberOfLines={1}>
                      {student.email}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setStudent(null)}
                    style={styles.clearStudentBtn}
                  >
                    <X size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Find a student</Text>
                <View style={styles.searchInputWrap}>
                  <Search size={16} color="#94A3B8" />
                  <TextInput
                    style={styles.searchInput}
                    value={query}
                    onChangeText={runSearch}
                    placeholder="Search by name or email"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {searchState === 'loading' && <ActivityIndicator size="small" color="#64748B" />}
                </View>
                {query.trim().length > 0 && query.trim().length < 2 && (
                  <Text style={styles.hintText}>Type at least 2 characters.</Text>
                )}
                {showDropdown && (
                  <View style={styles.resultsBox}>
                    <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                      {searchState === 'error' ? (
                        <Text style={styles.resultErr}>
                          Couldn’t search students: {searchError}
                        </Text>
                      ) : searchState === 'loading' && results.length === 0 ? (
                        <Text style={styles.resultMuted}>Searching…</Text>
                      ) : results.length === 0 ? (
                        <Text style={styles.resultMuted}>
                          No students match “{query.trim()}”.
                        </Text>
                      ) : (
                        results.map((s) => {
                          const taken = isTaken(s);
                          const meta = [s.department, s.college].filter(Boolean).join(' · ');
                          return (
                            <TouchableOpacity
                              key={s.name}
                              style={[styles.resultRow, taken && styles.resultRowDisabled]}
                              disabled={taken}
                              onPress={() => pickStudent(s)}
                              activeOpacity={0.75}
                            >
                              <TeamAvatar name={s.student_name} size="sm" />
                              <View style={{ flex: 1 }}>
                                <Text style={styles.resultName} numberOfLines={1}>
                                  {s.student_name}
                                </Text>
                                <Text style={styles.resultMeta} numberOfLines={1}>
                                  {s.email}
                                  {meta ? ` · ${meta}` : ''}
                                </Text>
                              </View>
                              {taken && (
                                <Text style={styles.takenBadge}>Already on team</Text>
                              )}
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </ScrollView>
                  </View>
                )}
              </View>
            )}

            <RoleField value={role} onChange={setRole} />
            <PermissionCards value={permission} onChange={setPermission} />

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={busy}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, busy && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Send size={15} color="#FFFFFF" />
              )}
              <Text style={styles.submitBtnText}>
                {busy ? 'Sending…' : 'Send invitation'}
              </Text>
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
    maxHeight: '90%',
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
    marginTop: 4,
    lineHeight: 17,
  },
  closeBtn: {
    padding: 4,
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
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
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#A5B4FC',
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 10,
  },
  selectedName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  selectedEmail: {
    fontSize: 12,
    color: '#64748B',
  },
  clearStudentBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 2,
  },
  hintText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  resultsBox: {
    marginTop: 6,
    maxHeight: 200,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  resultMuted: {
    padding: 12,
    fontSize: 13,
    color: '#64748B',
  },
  resultErr: {
    padding: 12,
    fontSize: 13,
    color: '#B91C1C',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  resultRowDisabled: {
    opacity: 0.55,
  },
  resultName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  resultMeta: {
    fontSize: 11,
    color: '#64748B',
  },
  takenBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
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
