import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { typography } from '@/theme/typography';
import {
  Users,
  Check,
  Calendar,
  Gauge,
  Plus,
  X,
  ChevronDown,
  Shield,
  Trash2
} from 'lucide-react-native';

const MODULES = [
  'Idea Discovery',
  'Business Model Canvas',
  'Market Intelligence',
  'Validation Lab',
  'Financial Planner',
  'Execution Hub',
  'Team & Collaboration',
  'Venture Assessment',
  'AI Co-pilot',
];

const CATEGORIES: Record<string, { desc: string; perms: string[] }> = {
  'Co-founder': {
    desc: 'Full access to all venture work. Only the admin changes permissions.',
    perms: ['VAER', 'VAER', 'VAER', 'VAER', 'VAER', 'VAER', 'V', 'VAER', 'VAER'],
  },
  'Research Lead': {
    desc: 'Owns customer and market research.',
    perms: ['VA', 'VAE', 'VAER', 'VAER', 'V', 'V', 'V', 'V', 'VA'],
  },
  'Product & Tech': {
    desc: 'Builds the MVP and manages execution tasks.',
    perms: ['V', 'V', 'V', 'VA', 'V', 'VAER', 'V', 'V', 'VA'],
  },
  'Finance Lead': {
    desc: 'Owns budgets, pricing and projections.',
    perms: ['V', 'V', 'V', 'V', 'VAER', 'V', 'V', 'VAE', 'VA'],
  },
  'Marketing & Outreach': {
    desc: 'Runs outreach, interviews and campaigns.',
    perms: ['V', 'V', 'VAE', 'VA', 'V', 'VAE', 'V', 'V', 'VA'],
  },
  'Advisor / Mentor': {
    desc: 'Reviews progress with read-only access.',
    perms: ['V', 'V', 'V', 'V', 'V', 'V', 'V', 'V', 'VA'],
  },
};

const ALL_TASKS = [
  'Interview 10 potential customers',
  'Finalize customer segments',
  'Complete competitor analysis',
  'Prepare MVP feature list',
  'Validate pricing assumptions',
  'Set up project workspace',
];

interface Collaborator {
  id: string;
  name: string;
  initials: string;
  email: string;
  category: string;
  isAdmin: boolean;
  scope: 'all' | 'area';
  tasks: string[];
  status: 'Active' | 'Invited';
  perms: string[];
}

export const TeamCollaborationScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();

  const [members, setMembers] = useState<Collaborator[]>([
    {
      id: 'ak',
      name: 'Aarav Kulkarni',
      initials: 'AK',
      email: 'aarav@stridenex.edu',
      category: 'Admin',
      isAdmin: true,
      scope: 'all',
      tasks: [],
      status: 'Active',
      perms: MODULES.map(() => 'VAER'),
    },
    {
      id: 'sn',
      name: 'Sneha Nair',
      initials: 'SN',
      email: 'sneha.nair@stridenex.edu',
      category: 'Product & Tech',
      isAdmin: false,
      scope: 'area',
      tasks: ['Prepare MVP feature list', 'Set up project workspace'],
      status: 'Active',
      perms: CATEGORIES['Product & Tech'].perms.slice(),
    },
    {
      id: 'rp',
      name: 'Rohan Patil',
      initials: 'RP',
      email: 'rohan.patil@stridenex.edu',
      category: 'Marketing & Outreach',
      isAdmin: false,
      scope: 'area',
      tasks: ['Interview 10 potential customers', 'Complete competitor analysis'],
      status: 'Active',
      perms: CATEGORIES['Marketing & Outreach'].perms.slice(),
    },
    {
      id: 'pd',
      name: 'Priya Deshmukh',
      initials: 'PD',
      email: 'priya.d@stridenex.edu',
      category: 'Research Lead',
      isAdmin: false,
      scope: 'area',
      tasks: ['Validate pricing assumptions'],
      status: 'Invited',
      perms: CATEGORIES['Research Lead'].perms.slice(),
    },
    {
      id: 'mj',
      name: 'Dr. Meera Joshi',
      initials: 'MJ',
      email: 'meera.joshi@mentors.in',
      category: 'Advisor / Mentor',
      isAdmin: false,
      scope: 'all',
      tasks: [],
      status: 'Active',
      perms: CATEGORIES['Advisor / Mentor'].perms.slice(),
    },
  ]);

  // Modals
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteCategory, setInviteCategory] = useState('Co-founder');
  const [inviteScope, setInviteScope] = useState<'area' | 'all'>('area');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  // Manage access state
  const [selectedMember, setSelectedMember] = useState<Collaborator | null>(null);
  const [draftCategory, setDraftCategory] = useState('Co-founder');
  const [draftScope, setDraftScope] = useState<'area' | 'all'>('area');
  const [draftTasks, setDraftTasks] = useState<string[]>([]);
  const [draftPerms, setDraftPerms] = useState<string[]>([]);
  const [showEditCategoryPicker, setShowEditCategoryPicker] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const handleOpenManageAccess = (m: Collaborator) => {
    setSelectedMember(m);
    setDraftCategory(m.category);
    setDraftScope(m.scope);
    setDraftTasks([...m.tasks]);
    setDraftPerms([...m.perms]);
    setShowEditCategoryPicker(false);
  };

  const handleSaveAccess = () => {
    if (!selectedMember) return;
    setMembers((prev) =>
      prev.map((item) =>
        item.id === selectedMember.id
          ? {
              ...item,
              category: draftCategory,
              scope: draftScope,
              tasks: draftScope === 'area' ? draftTasks : [],
              perms: draftPerms,
            }
          : item
      )
    );
    setSelectedMember(null);
    showToast(`Access updated for ${selectedMember.name}`);
  };

  const handleResetAccessToCategory = () => {
    if (CATEGORIES[draftCategory]) {
      setDraftPerms(CATEGORIES[draftCategory].perms.slice());
      showToast('Reset to category defaults');
    }
  };

  const handleRemoveMember = () => {
    if (!selectedMember) return;
    const name = selectedMember.name;
    setMembers((prev) => prev.filter((item) => item.id !== selectedMember.id));
    setSelectedMember(null);
    showToast(`${name} removed from the venture`);
  };

  const handleSendInvitation = () => {
    const name = inviteName.trim();
    const email = inviteEmail.trim();
    if (!name || !email.includes('@')) {
      showToast('Enter a name and a valid email');
      return;
    }

    const initials = name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const newMember: Collaborator = {
      id: `mem_${Date.now()}`,
      name,
      initials,
      email,
      category: inviteCategory,
      isAdmin: false,
      scope: inviteScope,
      tasks: [],
      status: 'Invited',
      perms: (CATEGORIES[inviteCategory]?.perms || []).slice(),
    };

    setMembers((prev) => [...prev, newMember]);
    setShowInviteModal(false);
    setInviteName('');
    setInviteEmail('');
    showToast(`Invitation sent to ${email}`);
  };

  const toggleDraftTask = (task: string) => {
    if (draftTasks.includes(task)) {
      setDraftTasks(draftTasks.filter((t) => t !== task));
    } else {
      setDraftTasks([...draftTasks, task]);
    }
  };

  const getAccessSummary = (m: Collaborator) => {
    const viewCount = m.perms.filter((p) => p.includes('V')).length;
    const editCount = m.perms.filter((p) => p.includes('E')).length;
    return `View ${viewCount} · Edit ${editCount} of ${MODULES.length} modules`;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>Team & Collaboration</Text>
          <Text style={styles.subtitle}>
            Add collaborators and control exactly what each person can see and do in your venture.
          </Text>

          {/* Action button */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => setShowInviteModal(true)}
              activeOpacity={0.8}
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
              <Text style={styles.primaryBtnText}>Invite Collaborator</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4 Metric KPI Cards matching HTML */}
        <View style={styles.kpiGrid}>
          {/* Members & collaborators */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Users size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#FFF7ED' }]}>
                <Text style={[styles.tagText, { color: '#C2410C' }]}>You are Admin</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>{members.length}</Text>
            <Text style={styles.kpiLabel}>Members & collaborators</Text>
          </View>

          {/* Active */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Check size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#ECFDF5' }]}>
                <Text style={[styles.tagText, { color: '#047857' }]}>Active</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>
              {members.filter((m) => m.status === 'Active').length}
            </Text>
            <Text style={styles.kpiLabel}>Active</Text>
          </View>

          {/* Pending invitations */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Calendar size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#FFFBEB' }]}>
                <Text style={[styles.tagText, { color: '#B45309' }]}>Pending</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>
              {members.filter((m) => m.status === 'Invited').length}
            </Text>
            <Text style={styles.kpiLabel}>Pending invitations</Text>
          </View>

          {/* Role categories */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Gauge size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#EEF2FF' }]}>
                <Text style={[styles.tagText, { color: '#0F0FBD' }]}>Presets</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>{Object.keys(CATEGORIES).length}</Text>
            <Text style={styles.kpiLabel}>Role categories</Text>
          </View>
        </View>

        {/* Members & Collaborators List Card matching HTML */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Members & collaborators</Text>
            <Text style={styles.cardSubtitle}>Only the admin can change access</Text>
          </View>

          <View style={styles.membersList}>
            {members.map((m) => (
              <View key={m.id} style={styles.memberItem}>
                <View style={styles.memberTop}>
                  <View style={styles.memberAvatar}>
                    <Text style={styles.memberAvatarText}>{m.initials}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.memberName}>{m.name}</Text>
                      {m.isAdmin && (
                        <View style={[styles.tag, { backgroundColor: '#FFF7ED' }]}>
                          <Text style={[styles.tagText, { color: '#C2410C' }]}>Admin</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.memberEmail}>{m.email}</Text>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: m.status === 'Active' ? '#ECFDF5' : '#FFFBEB' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: m.status === 'Active' ? '#047857' : '#B45309' },
                      ]}
                    >
                      {m.status}
                    </Text>
                  </View>
                </View>

                {/* Scope & Details */}
                <View style={styles.memberMetaRow}>
                  <Text style={styles.metaLabel}>Role Category: </Text>
                  <Text style={styles.metaValue}>{m.isAdmin ? 'Owner' : m.category}</Text>
                </View>

                <View style={styles.memberMetaRow}>
                  <Text style={styles.metaLabel}>Scope: </Text>
                  <Text style={styles.metaValue}>
                    {m.scope === 'all' ? 'Entire venture' : 'Assigned work only'}
                  </Text>
                </View>

                {m.tasks.length > 0 && (
                  <View style={styles.tasksBox}>
                    <Text style={styles.tasksBoxHeading}>Assigned work:</Text>
                    {m.tasks.map((task, ti) => (
                      <Text key={ti} style={styles.taskLine}>
                        • {task}
                      </Text>
                    ))}
                  </View>
                )}

                <View style={styles.memberFooter}>
                  <Text style={styles.accessSummaryText}>{getAccessSummary(m)}</Text>
                  {m.isAdmin ? (
                    <Text style={styles.fullAccessText}>Full access</Text>
                  ) : (
                    <TouchableOpacity
                      style={styles.manageAccessBtn}
                      onPress={() => handleOpenManageAccess(m)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.manageAccessBtnText}>Manage access</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Access Levels Card matching HTML */}
        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={styles.cardTitle}>Access levels</Text>
          <View style={styles.accessLevelsGrid}>
            <View style={styles.accessLevelItem}>
              <Text style={styles.accessLevelName}>View (V)</Text>
              <Text style={styles.accessLevelDesc}>See the content (read)</Text>
            </View>
            <View style={styles.accessLevelItem}>
              <Text style={styles.accessLevelName}>Contribute (A)</Text>
              <Text style={styles.accessLevelDesc}>Add new items (create)</Text>
            </View>
            <View style={styles.accessLevelItem}>
              <Text style={styles.accessLevelName}>Edit (E)</Text>
              <Text style={styles.accessLevelDesc}>Change existing items (update)</Text>
            </View>
            <View style={styles.accessLevelItem}>
              <Text style={styles.accessLevelName}>Remove (R)</Text>
              <Text style={styles.accessLevelDesc}>Delete items (delete)</Text>
            </View>
          </View>
        </View>

        {/* Role Categories Presets matching HTML */}
        <View style={{ marginTop: 16 }}>
          <Text style={[styles.title, { fontSize: 18, marginBottom: 10 }]}>Role categories</Text>
          <View style={styles.roleCategoriesList}>
            {Object.entries(CATEGORIES).map(([catName, catData]) => {
              const editableCount = catData.perms.filter((p) => p.includes('E')).length;
              return (
                <View key={catName} style={styles.categoryCard}>
                  <Text style={styles.categoryCardName}>{catName}</Text>
                  <Text style={styles.categoryCardDesc}>{catData.desc}</Text>
                  <View style={[styles.tag, { backgroundColor: '#EEF2FF', alignSelf: 'flex-start' }]}>
                    <Text style={[styles.tagText, { color: '#0F0FBD' }]}>
                      {editableCount} modules editable
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Floating Toast */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Check size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Invite Collaborator Modal matching HTML tinv() */}
      <Modal
        visible={showInviteModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowInviteModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowInviteModal(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Invite a collaborator</Text>
              <TouchableOpacity onPress={() => setShowInviteModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              They get access based on the category you choose. You can fine-tune permissions afterwards.
            </Text>

            <Text style={styles.inputLabel}>Full name</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Full name"
              placeholderTextColor="#94A3B8"
              value={inviteName}
              onChangeText={setInviteName}
            />

            <Text style={styles.inputLabel}>Email address</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Email address"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={inviteEmail}
              onChangeText={setInviteEmail}
            />

            <Text style={styles.inputLabel}>Category</Text>
            <TouchableOpacity
              style={styles.dropdownBtn}
              onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
            >
              <Text style={styles.dropdownBtnText}>{inviteCategory}</Text>
              <ChevronDown size={16} color="#64748B" />
            </TouchableOpacity>

            {showCategoryDropdown && (
              <View style={styles.dropdownOptions}>
                {Object.keys(CATEGORIES).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setInviteCategory(cat);
                      setShowCategoryDropdown(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        inviteCategory === cat && { fontWeight: '700', color: '#0F0FBD' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.categoryDescText}>{CATEGORIES[inviteCategory]?.desc}</Text>

            <Text style={styles.inputLabel}>Access scope</Text>
            <View style={styles.pillsRow}>
              <TouchableOpacity
                style={[styles.pill, inviteScope === 'area' && styles.pillActive]}
                onPress={() => setInviteScope('area')}
              >
                <Text style={[styles.pillText, inviteScope === 'area' && styles.pillTextActive]}>
                  Assigned work only
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, inviteScope === 'all' && styles.pillActive]}
                onPress={() => setInviteScope('all')}
              >
                <Text style={[styles.pillText, inviteScope === 'all' && styles.pillTextActive]}>
                  Entire venture
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowInviteModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryModalBtn}
                onPress={handleSendInvitation}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryModalBtnText}>Send invitation</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Manage Access Modal matching HTML tp() */}
      <Modal
        visible={!!selectedMember}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedMember(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedMember(null)}
        >
          <View style={[styles.modalCard, { maxHeight: '90%' }]} onStartShouldSetResponder={() => true}>
            {selectedMember && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.memberAvatar}>
                      <Text style={styles.memberAvatarText}>{selectedMember.initials}</Text>
                    </View>
                    <View>
                      <Text style={styles.modalTitle}>{selectedMember.name}</Text>
                      <Text style={styles.memberEmail}>{selectedMember.email}</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedMember(null)}>
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 10 }}>
                  <Text style={styles.inputLabel}>Category</Text>
                  <TouchableOpacity
                    style={styles.dropdownBtn}
                    onPress={() => setShowEditCategoryPicker(!showEditCategoryPicker)}
                  >
                    <Text style={styles.dropdownBtnText}>{draftCategory}</Text>
                    <ChevronDown size={16} color="#64748B" />
                  </TouchableOpacity>

                  {showEditCategoryPicker && (
                    <View style={styles.dropdownOptions}>
                      {Object.keys(CATEGORIES).map((cat) => (
                        <TouchableOpacity
                          key={cat}
                          style={styles.dropdownOption}
                          onPress={() => {
                            setDraftCategory(cat);
                            setShowEditCategoryPicker(false);
                            if (CATEGORIES[cat]) {
                              setDraftPerms(CATEGORIES[cat].perms.slice());
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              draftCategory === cat && { fontWeight: '700', color: '#0F0FBD' },
                            ]}
                          >
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <Text style={styles.categoryDescText}>{CATEGORIES[draftCategory]?.desc}</Text>

                  <Text style={[styles.inputLabel, { marginTop: 14 }]}>Access scope</Text>
                  <View style={styles.pillsRow}>
                    <TouchableOpacity
                      style={[styles.pill, draftScope === 'area' && styles.pillActive]}
                      onPress={() => setDraftScope('area')}
                    >
                      <Text style={[styles.pillText, draftScope === 'area' && styles.pillTextActive]}>
                        Assigned work only
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.pill, draftScope === 'all' && styles.pillActive]}
                      onPress={() => setDraftScope('all')}
                    >
                      <Text style={[styles.pillText, draftScope === 'all' && styles.pillTextActive]}>
                        Entire venture
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {draftScope === 'area' ? (
                    <View style={{ marginTop: 12 }}>
                      <Text style={styles.inputLabel}>Assigned tasks</Text>
                      {ALL_TASKS.map((t) => {
                        const isAssigned = draftTasks.includes(t);
                        return (
                          <TouchableOpacity
                            key={t}
                            style={styles.taskToggleRow}
                            onPress={() => toggleDraftTask(t)}
                          >
                            <View style={[styles.checkbox, isAssigned && styles.checkboxActive]}>
                              {isAssigned && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
                            </View>
                            <Text style={styles.taskToggleText}>{t}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <View style={styles.scopeNote}>
                      <Text style={styles.scopeNoteText}>
                        This person can work on every item in the venture, within the permissions below.
                      </Text>
                    </View>
                  )}
                </ScrollView>

                <View style={styles.manageModalActions}>
                  <TouchableOpacity
                    style={styles.primaryModalBtn}
                    onPress={handleSaveAccess}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryModalBtnText}>Save access</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={handleResetAccessToCategory}
                  >
                    <Text style={styles.cancelBtnText}>Reset to category</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.removeMemberBtn}
                    onPress={handleRemoveMember}
                  >
                    <Trash2 size={14} color="#B91C1C" style={{ marginRight: 4 }} />
                    <Text style={styles.removeMemberText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F6F8', // var(--bg) from HTML
  },
  container: {
    flex: 1,
    backgroundColor: '#F6F6F8',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  actionsRow: {
    marginTop: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  kpiLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  tag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
  },
  cardHeaderRow: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  membersList: {
    gap: 14,
  },
  memberItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 14,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2E2ED9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  memberEmail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  statusPill: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  memberMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  metaLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  tasksBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
  },
  tasksBoxHeading: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 2,
  },
  taskLine: {
    fontSize: 12,
    color: '#475569',
    marginTop: 1,
  },
  memberFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  accessSummaryText: {
    fontSize: 12,
    color: '#64748B',
  },
  fullAccessText: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
  },
  manageAccessBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  manageAccessBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  accessLevelsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  accessLevelItem: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
  },
  accessLevelName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  accessLevelDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  roleCategoriesList: {
    gap: 10,
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  categoryCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryCardDesc: {
    fontSize: 12,
    color: '#475569',
    marginVertical: 6,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginTop: 8,
    marginBottom: 4,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  dropdownBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dropdownBtnText: {
    fontSize: 13,
    color: '#0F172A',
  },
  dropdownOptions: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  dropdownOption: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  dropdownOptionText: {
    fontSize: 13,
    color: '#334155',
  },
  categoryDescText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  pillActive: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  taskToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkboxActive: {
    backgroundColor: '#2E2ED9',
    borderColor: '#2E2ED9',
  },
  taskToggleText: {
    fontSize: 12.5,
    color: '#334155',
    flex: 1,
  },
  scopeNote: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  scopeNoteText: {
    fontSize: 12,
    color: '#92400E',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  manageModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexWrap: 'wrap',
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  primaryModalBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  primaryModalBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  removeMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  removeMemberText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 100,
  },
  toastText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});
