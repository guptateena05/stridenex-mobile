import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { Award, CheckCircle2, ShieldCheck, X } from 'lucide-react-native';
import { addSkillEndorsement, getStudentSkillLedger } from '@/api/industry.services';
import { parseBackendError } from '@/utils/error.utils';

interface SkillItem {
  name: string;
  skill?: string;
  skill_name?: string;
  skill_category?: string;
  current_level?: string;
  endorsement_count?: number;
  industry_endorsed?: number | boolean;
  ai_verified?: number | boolean;
}

const LEVELS: Array<'Beginner' | 'Intermediate' | 'Advanced'> = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const StudentSkillEndorseSection = ({
  studentEmail,
  companyName = '',
}: {
  studentEmail?: string | null;
  companyName?: string;
}) => {
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const [endorsedLevel, setEndorsedLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSkills = useCallback(async () => {
    if (!studentEmail) {
      setSkills([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getStudentSkillLedger(studentEmail);
      const list = res?.message?.skills || res?.data?.skills || res?.skills || [];
      setSkills(Array.isArray(list) ? list : []);
    } catch (err: any) {
      console.error('Failed to load skill ledger:', err);
      setError(parseBackendError(err, "Failed to load student's skills."));
    } finally {
      setLoading(false);
    }
  }, [studentEmail]);

  useEffect(() => {
    loadSkills();
    setActiveSkillId(null);
    setComment('');
  }, [loadSkills]);

  const handleOpenEndorse = (skill: SkillItem) => {
    const current = (skill.current_level || 'Intermediate') as 'Beginner' | 'Intermediate' | 'Advanced';
    setEndorsedLevel(LEVELS.includes(current) ? current : 'Intermediate');
    setComment('');
    setActiveSkillId(activeSkillId === skill.name ? null : skill.name);
  };

  const handleSubmitEndorse = async (skill: SkillItem) => {
    if (!skill.name || submitting) return;
    setSubmitting(true);
    try {
      const res = await addSkillEndorsement({
        student_skill: skill.name,
        endorsed_level: endorsedLevel,
        endorser_role: 'Industry',
        endorser_company: companyName,
        comment: comment.trim(),
      });
      const msg = res?.message?.message || res?.message || 'Skill endorsed successfully!';
      Alert.alert('Success', typeof msg === 'string' ? msg : 'Skill endorsed successfully!');
      setActiveSkillId(null);
      setComment('');
      await loadSkills();
    } catch (err: any) {
      Alert.alert('Error', parseBackendError(err, 'Failed to endorse skill.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.sectionCard}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Award size={16} color="#F59E0B" />
          <Text style={styles.headerTitle}>SKILL LEDGER & ENDORSEMENTS</Text>
        </View>
        {skills.length > 0 && (
          <Text style={styles.countText}>
            {skills.length} {skills.length === 1 ? 'skill' : 'skills'}
          </Text>
        )}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color="#7C3AED" />
          <Text style={styles.mutedText}>Loading skill ledger...</Text>
        </View>
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : skills.length === 0 ? (
        <Text style={styles.mutedText}>No skills found in this student's ledger.</Text>
      ) : (
        <View style={styles.skillList}>
          {skills.map((s) => {
            const label = s.skill || s.skill_name || s.name;
            const isOpen = activeSkillId === s.name;
            return (
              <View key={s.name} style={styles.skillItem}>
                <View style={styles.skillTopRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <View style={styles.skillNameRow}>
                      <Text style={styles.skillName}>{label}</Text>
                      {s.ai_verified ? (
                        <View style={styles.aiBadge}>
                          <ShieldCheck size={10} color="#2563EB" />
                          <Text style={styles.aiBadgeText}>AI</Text>
                        </View>
                      ) : null}
                      {s.industry_endorsed ? (
                        <View style={styles.endorsedBadge}>
                          <CheckCircle2 size={10} color="#059669" />
                          <Text style={styles.endorsedBadgeText}>Endorsed</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.skillMeta}>
                      {s.skill_category || 'Skill'} • {s.current_level || 'Beginner'} •{' '}
                      {s.endorsement_count || 0} endorsements
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.endorseToggleBtn}
                    onPress={() => handleOpenEndorse(s)}
                  >
                    <Text style={styles.endorseToggleText}>
                      {isOpen ? 'Cancel' : 'Endorse'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {isOpen && (
                  <View style={styles.formBox}>
                    <Text style={styles.fieldLabel}>ENDORSED LEVEL</Text>
                    <View style={styles.levelRow}>
                      {LEVELS.map((lvl) => (
                        <TouchableOpacity
                          key={lvl}
                          style={[
                            styles.levelBtn,
                            endorsedLevel === lvl && styles.levelBtnActive,
                          ]}
                          onPress={() => setEndorsedLevel(lvl)}
                        >
                          <Text
                            style={[
                              styles.levelBtnText,
                              endorsedLevel === lvl && styles.levelBtnTextActive,
                            ]}
                          >
                            {lvl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={styles.fieldLabel}>COMMENT (OPTIONAL)</Text>
                    <TextInput
                      style={styles.commentInput}
                      placeholder="Add endorsement feedback..."
                      placeholderTextColor="#94A3B8"
                      value={comment}
                      onChangeText={setComment}
                    />

                    <TouchableOpacity
                      style={[styles.confirmBtn, submitting && { opacity: 0.6 }]}
                      onPress={() => handleSubmitEndorse(s)}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Award size={14} color="#FFFFFF" />
                          <Text style={styles.confirmBtnText}>Confirm Endorsement</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

export const StudentSkillLedgerModal = ({
  visible,
  onClose,
  studentName,
  studentEmail,
  studentCollege,
  companyName,
}: {
  visible: boolean;
  onClose: () => void;
  studentName: string;
  studentEmail: string;
  studentCollege?: string;
  companyName?: string;
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {studentName || 'Student Skill Ledger'}
              </Text>
              {studentCollege ? (
                <Text style={styles.modalSub} numberOfLines={1}>
                  {studentCollege}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.modalClose}>
              <X size={20} color="#CBD5E1" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <StudentSkillEndorseSection
              studentEmail={studentEmail}
              companyName={companyName}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: 0.5,
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  centerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  mutedText: {
    fontSize: 12,
    color: '#64748B',
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
  },
  skillList: {
    gap: 10,
  },
  skillItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  skillTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skillNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  aiBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
  },
  endorsedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  endorsedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  skillMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  endorseToggleBtn: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  endorseToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  formBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 6,
  },
  levelRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  levelBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  levelBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  levelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  levelBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  commentInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: '#0F172A',
    marginBottom: 10,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingVertical: 10,
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    backgroundColor: '#0F172A',
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  modalClose: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
});
