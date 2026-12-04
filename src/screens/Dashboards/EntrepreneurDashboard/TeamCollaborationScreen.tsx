import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  AlertTriangle,
  ChevronDown,
  Crown,
  Eye,
  FolderOpen,
  Lock,
  MailPlus,
  PenLine,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getVentures, type ApiVenture } from '@/api/venture.services';
import {
  teamService,
  toPermission,
  type CollaboratorPermission,
  type PendingInvitation,
  type TeamMemberRecord,
  type TeamMembersResponse,
} from '@/api/team.services';
import { getStageBadgeTone } from '@/components/venturelab/execution/executionHelpers';
import {
  QuickCreateVentureModal,
  VentureSwitcherModal,
  type DropdownAnchor,
} from '@/components/venturelab/shared/VentureSwitcherModal';
import { EditMemberModal } from '@/components/venturelab/team/EditMemberModal';
import { InviteMemberModal, type InviteInput } from '@/components/venturelab/team/InviteMemberModal';
import { PendingInvitationsCard } from '@/components/venturelab/team/PendingInvitationsCard';
import { TeamMemberList } from '@/components/venturelab/team/TeamMemberList';
import { errMsg, PERMISSION_COPY } from '@/components/venturelab/team/TeamPrimitives';

type TeamLoadState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; team: TeamMembersResponse };

export const TeamCollaborationScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { userName } = useAuth();
  const { showToast } = useToast();

  // Signed-in email to mark "(you)" in member rows
  const [meEmail, setMeEmail] = useState<string | null>(userName || null);

  // Ventures + active venture state (matches mobile VentureLab tabs)
  const [ventures, setVentures] = useState<ApiVenture[]>([]);
  const [activeVenture, setActiveVenture] = useState<ApiVenture | null>(null);
  const [venturesLoading, setVenturesLoading] = useState<boolean>(true);
  const [venturesError, setVenturesError] = useState<string | null>(null);

  // Pending invitations waiting for the signed-in student
  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);

  // Team load state for active venture
  const [teamLoad, setTeamLoad] = useState<TeamLoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Venture Switcher + Quick Create modals
  const [showVenturePicker, setShowVenturePicker] = useState(false);
  const [showCreateVenture, setShowCreateVenture] = useState(false);
  const [dropdownAnchor, setDropdownAnchor] = useState<DropdownAnchor | null>(null);
  const ventureTriggerRef = useRef<View>(null);

  // Team action modals
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberRecord | null>(null);
  const [removingMember, setRemovingMember] = useState<TeamMemberRecord | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const activeVentureIdRef = useRef<string | null>(null);
  const isFetchingRef = useRef(false);

  const loadInvitations = useCallback(async () => {
    try {
      const list = await teamService.getMyInvitations();
      setInvitations(list);
    } catch {
      /* failed invitations fetch simply shows none, matching Web */
    }
  }, []);

  const fetchTeamForVenture = useCallback(async (ventureId: string) => {
    if (!ventureId) return;
    setTeamLoad({ status: 'loading' });
    try {
      const team = await teamService.getTeamMembers(ventureId);
      if (activeVentureIdRef.current !== ventureId) return;
      setTeamLoad({ status: 'ready', team });
    } catch (e) {
      if (activeVentureIdRef.current !== ventureId) return;
      setTeamLoad({ status: 'error', error: errMsg(e) });
    }
  }, []);

  /** Re-read the team after a change; a failed refresh keeps what is on screen. */
  const refreshTeamQuietly = useCallback(async (ventureId: string) => {
    if (!ventureId) return;
    try {
      const team = await teamService.getTeamMembers(ventureId);
      if (activeVentureIdRef.current !== ventureId) return;
      setTeamLoad({ status: 'ready', team });
    } catch {
      /* keep current view */
    }
  }, []);

  const initialize = useCallback(
    async (preferredVentureId?: string, isPull = false) => {
      if (isFetchingRef.current && !isPull) return;
      isFetchingRef.current = true;
      if (isPull) setRefreshing(true);
      else setVenturesLoading(true);
      setVenturesError(null);

      try {
        const storedEmail = (await AsyncStorage.getItem('userEmail')) || userName || null;
        setMeEmail(storedEmail);

        const [resp] = await Promise.all([getVentures(), loadInvitations()]);
        const targetId =
          preferredVentureId ||
          route?.params?.ventureId ||
          (await AsyncStorage.getItem('activeVentureId'));

        if (Array.isArray(resp) && resp.length > 0) {
          setVentures(resp);
          const matched =
            resp.find((v) => v.name === targetId) ||
            resp.find((v) => v.status !== 'Archived') ||
            resp[0];
          activeVentureIdRef.current = matched.name;
          setActiveVenture(matched);
          await AsyncStorage.setItem('activeVentureId', matched.name);
          await AsyncStorage.setItem('activeVentureName', matched.venture_name || matched.name);
          await fetchTeamForVenture(matched.name);
        } else {
          setVentures([]);
          activeVentureIdRef.current = null;
          setActiveVenture(null);
        }
      } catch (e) {
        setVenturesError(errMsg(e));
      } finally {
        setVenturesLoading(false);
        setRefreshing(false);
        isFetchingRef.current = false;
      }
    },
    [route?.params?.ventureId, userName, loadInvitations, fetchTeamForVenture]
  );

  useFocusEffect(
    useCallback(() => {
      initialize();
    }, [initialize])
  );

  const openVenturePicker = () => {
    if (ventureTriggerRef.current) {
      ventureTriggerRef.current.measureInWindow((x, y, width, height) => {
        setDropdownAnchor({ x, y, width, height });
        setShowVenturePicker(true);
      });
    } else {
      setDropdownAnchor(null);
      setShowVenturePicker(true);
    }
  };

  const handleSelectVenture = async (ven: ApiVenture) => {
    setShowVenturePicker(false);
    if (ven.name === activeVenture?.name) return;
    activeVentureIdRef.current = ven.name;
    setActiveVenture(ven);
    setInviteOpen(false);
    setEditingMember(null);
    setRemovingMember(null);
    await AsyncStorage.setItem('activeVentureId', ven.name);
    await AsyncStorage.setItem('activeVentureName', ven.venture_name || ven.name);
    showToast(`Active venture: "${ven.venture_name || ven.name}"`, 'info');
    await fetchTeamForVenture(ven.name);
  };

  const handleRespondInvitation = async (
    inv: PendingInvitation,
    response: 'Accepted' | 'Declined'
  ) => {
    await teamService.respondInvitation(inv.name, response);
    setInvitations((xs) => xs.filter((x) => x.name !== inv.name));
    if (response !== 'Accepted') return;
    // Reload venture list and open the joined venture cleanly
    await AsyncStorage.setItem('activeVentureId', inv.venture);
    if (inv.venture_name) {
      await AsyncStorage.setItem('activeVentureName', inv.venture_name);
    }
    await initialize(inv.venture, true);
  };

  const team = teamLoad.status === 'ready' ? teamLoad.team : null;
  const permissionFromList = toPermission(activeVenture?.my_permission) ?? 'Owner';
  const isOwner = team ? team.my_permission === 'Owner' : permissionFromList === 'Owner';

  const ventureName = activeVenture?.venture_name || activeVenture?.name || 'this venture';

  const excludedStudents = useMemo(() => {
    if (!team) return new Set<string>();
    const { owner, data: members } = team;
    return new Set(
      [
        owner?.student_email,
        owner?.student,
        ...members
          .filter((m) => m.invitation_status !== 'Declined')
          .flatMap((m) => [m.student_email, m.student]),
      ]
        .filter((x): x is string => !!x)
        .map((x) => x.toLowerCase())
    );
  }, [team]);

  const handleInvite = async (input: InviteInput) => {
    if (!activeVenture) return;
    await teamService.inviteTeamMember({
      venture: activeVenture.name,
      student: input.student,
      role_title: input.role_title,
      permission_level: input.permission_level,
    });
    setInviteOpen(false);
    showToast(`Invitation sent to ${input.student_name}`, 'success');
    await refreshTeamQuietly(activeVenture.name);
  };

  const handleSaveMember = async (
    member: TeamMemberRecord,
    patch: { role_title?: string; permission_level?: CollaboratorPermission }
  ) => {
    if (!activeVenture) return;
    await teamService.updateTeamMember({ name: member.name, ...patch });
    setEditingMember(null);
    showToast(
      patch.permission_level
        ? `${member.student_name} is now ${patch.permission_level === 'Editor' ? 'an Editor' : 'a Viewer'}`
        : `${member.student_name}’s role updated`,
      'success'
    );
    await refreshTeamQuietly(activeVenture.name);
  };

  const confirmRemove = async () => {
    if (!removingMember || !activeVenture) return;
    setRemoveBusy(true);
    try {
      await teamService.removeTeamMember(removingMember.name);
      showToast(`${removingMember.student_name} removed from ${ventureName}`, 'info');
      setRemovingMember(null);
      await refreshTeamQuietly(activeVenture.name);
    } catch (e) {
      showToast(`Couldn’t remove ${removingMember.student_name}: ${errMsg(e)}`, 'error');
    } finally {
      setRemoveBusy(false);
    }
  };

  const goToMyVentures = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('ModuleTabs', { screen: 'My Ventures' });
    } else {
      navigation.navigate('My Ventures');
    }
  };

  const renderTeamBody = () => {
    if (!activeVenture) {
      return (
        <View style={styles.sectionGap}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageTitle}>Team &amp; Collaboration</Text>
            <Text style={styles.pageSubtitle}>
              Build your venture with co-founders and teammates.
            </Text>
          </View>

          {venturesLoading ? (
            <View style={styles.centerCard}>
              <ActivityIndicator size="small" color="#0F0FBD" />
              <Text style={styles.loadingText}>Loading your ventures…</Text>
            </View>
          ) : venturesError ? (
            <View style={styles.centerCard}>
              <View style={styles.emptyIconCircle}>
                <AlertTriangle size={24} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>Couldn’t load your ventures</Text>
              <Text style={styles.emptyBody}>{venturesError}</Text>
              <TouchableOpacity
                style={styles.accentBtn}
                onPress={() => initialize(undefined, false)}
              >
                <Text style={styles.accentBtnText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.centerCard}>
              <View style={styles.emptyIconCircle}>
                <FolderOpen size={24} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>No venture selected</Text>
              <Text style={styles.emptyBody}>
                {invitations.length > 0
                  ? 'Accept an invitation above to join that venture and see its team, or start a venture of your own.'
                  : 'Create a venture to invite collaborators, or wait for a founder to invite you to theirs.'}
              </Text>
              <TouchableOpacity style={styles.accentBtn} onPress={goToMyVentures}>
                <Text style={styles.accentBtnText}>Go to My Ventures</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }

    const headerSection = (
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Team &amp; Collaboration</Text>
        <Text style={styles.pageSubtitle}>
          Invite collaborators to {ventureName} as Editors (read &amp; write) or Viewers (read only).
        </Text>

        {isOwner ? (
          <TouchableOpacity
            style={[styles.inviteBtn, !team && styles.disabledBtn]}
            disabled={!team}
            onPress={() => setInviteOpen(true)}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.inviteBtnText}>Invite Collaborator</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.readOnlyPill}>
            <Lock size={14} color="#475569" />
            <Text style={styles.readOnlyPillText}>
              Only the venture owner can invite members or change permissions.
            </Text>
          </View>
        )}
      </View>
    );

    if (teamLoad.status === 'loading') {
      return (
        <View style={styles.sectionGap}>
          {headerSection}
          <View style={styles.centerCard}>
            <ActivityIndicator size="small" color="#0F0FBD" />
            <Text style={styles.loadingText}>Loading the team…</Text>
          </View>
        </View>
      );
    }

    if (teamLoad.status === 'error') {
      return (
        <View style={styles.sectionGap}>
          {headerSection}
          <View style={styles.centerCard}>
            <View style={styles.emptyIconCircle}>
              <AlertTriangle size={24} color="#64748B" />
            </View>
            <Text style={styles.emptyTitle}>Couldn’t load the team</Text>
            <Text style={styles.emptyBody}>{teamLoad.error}</Text>
            <TouchableOpacity
              style={styles.accentBtn}
              onPress={() => fetchTeamForVenture(activeVenture.name)}
            >
              <Text style={styles.accentBtnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    const { owner, data: members } = teamLoad.team;
    const accepted = members.filter((m) => m.invitation_status === 'Accepted');
    const pending = members.filter((m) => m.invitation_status === 'Invited').length;
    const editors = accepted.filter((m) => m.permission_level === 'Editor').length;

    return (
      <View style={styles.sectionGap}>
        {headerSection}

        {/* 4 Metric KPI Cards matching Web TeamView */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <View style={[styles.metricIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Users size={16} color="#0F0FBD" />
              </View>
              <Text style={styles.metricLabel}>Total Members</Text>
              <Text style={styles.metricValue}>{(owner ? 1 : 0) + accepted.length}</Text>
              <Text style={styles.metricHint}>Owner + collaborators</Text>
            </View>

            <View style={styles.metricCard}>
              <View style={[styles.metricIconBox, { backgroundColor: '#ECFDF5' }]}>
                <UserCheck size={16} color="#059669" />
              </View>
              <Text style={styles.metricLabel}>Active Collaborators</Text>
              <Text style={styles.metricValue}>{accepted.length}</Text>
              <Text style={styles.metricHint}>Accepted invitations</Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <View style={[styles.metricIconBox, { backgroundColor: '#FFF7ED' }]}>
                <MailPlus size={16} color="#EA580C" />
              </View>
              <Text style={styles.metricLabel}>Pending Invites</Text>
              <Text style={styles.metricValue}>{pending}</Text>
              <Text style={styles.metricHint}>Waiting for a reply</Text>
            </View>

            <View style={styles.metricCard}>
              <View style={[styles.metricIconBox, { backgroundColor: '#F5F3FF' }]}>
                <PenLine size={16} color="#7C3AED" />
              </View>
              <Text style={styles.metricLabel}>Write Access</Text>
              <Text style={styles.metricValue}>{(owner ? 1 : 0) + editors}</Text>
              <Text style={styles.metricHint}>Owner + editors</Text>
            </View>
          </View>
        </View>

        {/* Members & Collaborators Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Members &amp; collaborators</Text>
            <Text style={styles.cardSubtitle}>
              {isOwner ? 'You manage access as the owner' : 'Only the owner can change access'}
            </Text>
          </View>

          <TeamMemberList
            owner={owner}
            members={members}
            isOwner={isOwner}
            me={meEmail}
            onEdit={setEditingMember}
            onRemove={setRemovingMember}
          />

          {members.length === 0 && (
            <View style={styles.noMembersFooter}>
              <Text style={styles.noMembersText}>
                {isOwner
                  ? 'No collaborators yet. Invite a co-founder or teammate to build this venture with you.'
                  : 'No other collaborators yet.'}
              </Text>
            </View>
          )}
        </View>

        {/* Access Levels Card matching Web */}
        <View style={[styles.card, styles.accessCard]}>
          <Text style={styles.cardTitle}>Access levels</Text>

          <View style={styles.accessList}>
            <View style={styles.accessItem}>
              <View style={[styles.accessIconBox, { backgroundColor: '#FFF7ED' }]}>
                <Crown size={18} color="#C2410C" />
              </View>
              <Text style={styles.accessText}>
                <Text style={styles.accessBold}>Owner:</Text> full access, plus inviting members,
                changing permissions and deleting the venture.
              </Text>
            </View>

            <View style={styles.accessItem}>
              <View style={[styles.accessIconBox, { backgroundColor: '#EEF2FF' }]}>
                <PenLine size={18} color="#4338CA" />
              </View>
              <Text style={styles.accessText}>
                <Text style={styles.accessBold}>{PERMISSION_COPY.Editor.title}:</Text>{' '}
                {PERMISSION_COPY.Editor.body}
              </Text>
            </View>

            <View style={styles.accessItem}>
              <View style={[styles.accessIconBox, { backgroundColor: '#F1F5F9' }]}>
                <Eye size={18} color="#475569" />
              </View>
              <Text style={styles.accessText}>
                <Text style={styles.accessBold}>{PERMISSION_COPY.Viewer.title}:</Text>{' '}
                {PERMISSION_COPY.Viewer.body}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => initialize(activeVenture?.name, true)}
            colors={['#0F0FBD']}
          />
        }
      >
        {/* Top Breadcrumb + Venture Switcher Bar */}
        <View style={styles.breadcrumbBar}>
          <Text style={styles.breadcrumbPathText}>
            StrideNex / VentureLab / <Text style={styles.breadcrumbActiveText}>Team</Text>
          </Text>

          {activeVenture && (
            <View ref={ventureTriggerRef} collapsable={false}>
              <TouchableOpacity
                style={styles.venturePill}
                onPress={openVenturePicker}
                activeOpacity={0.8}
              >
                <View style={styles.ventureAvatar}>
                  <Text style={styles.ventureAvatarText}>
                    {(activeVenture.venture_name || activeVenture.name).trim().charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.venturePillName} numberOfLines={1}>
                  {activeVenture.venture_name || activeVenture.name}
                </Text>
                <View
                  style={[
                    styles.stageTag,
                    { backgroundColor: getStageBadgeTone(activeVenture.stage).bg },
                  ]}
                >
                  <Text
                    style={[
                      styles.stageTagText,
                      { color: getStageBadgeTone(activeVenture.stage).text },
                    ]}
                  >
                    {activeVenture.stage || 'Discovery'}
                  </Text>
                </View>
                <ChevronDown size={14} color="#64748B" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Invitations come first, whether or not a venture is selected */}
        <PendingInvitationsCard
          title="Invitations for You"
          invitations={invitations}
          onRespond={handleRespondInvitation}
        />

        {renderTeamBody()}
      </ScrollView>

      {/* Modals */}
      {isOwner && (
        <InviteMemberModal
          visible={inviteOpen}
          onClose={() => setInviteOpen(false)}
          excluded={excludedStudents}
          onInvite={handleInvite}
        />
      )}

      {isOwner && (
        <EditMemberModal
          member={editingMember}
          onClose={() => setEditingMember(null)}
          onSave={handleSaveMember}
        />
      )}

      {/* Remove Collaborator Confirmation Modal */}
      <Modal
        visible={isOwner && removingMember !== null}
        transparent
        animationType="fade"
        onRequestClose={() => !removeBusy && setRemovingMember(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>
              {removingMember ? `Remove ${removingMember.student_name}?` : 'Remove collaborator?'}
            </Text>
            <Text style={styles.confirmDesc}>
              Their access will be revoked and any assigned tasks will be unassigned.
            </Text>
            <Text style={styles.confirmSub}>You can invite them again later.</Text>

            <View style={styles.confirmFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setRemovingMember(null)}
                disabled={removeBusy}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerBtn, removeBusy && { opacity: 0.65 }]}
                onPress={confirmRemove}
                disabled={removeBusy}
              >
                {removeBusy && <ActivityIndicator size="small" color="#FFFFFF" />}
                <Text style={styles.dangerBtnText}>
                  {removeBusy ? 'Removing…' : 'Remove'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Shared Anchored Venture Switcher & Quick Create Venture */}
      <VentureSwitcherModal
        visible={showVenturePicker}
        anchor={dropdownAnchor}
        ventures={ventures.map((v) => ({
          id: v.name,
          name: v.venture_name || v.name,
          stage: v.stage,
          sector: v.industry_sector,
          archived: v.status === 'Archived',
          raw: v,
        }))}
        activeVentureId={activeVenture?.name || null}
        onClose={() => setShowVenturePicker(false)}
        onSelect={(item) => {
          if (item.raw) {
            handleSelectVenture(item.raw as ApiVenture);
          }
        }}
        onCreateNew={() => setShowCreateVenture(true)}
      />

      <QuickCreateVentureModal
        visible={showCreateVenture}
        onClose={() => setShowCreateVenture(false)}
        onCreated={(created) => {
          setVentures((prev) => [created, ...prev.filter((v) => v.name !== created.name)]);
          handleSelectVenture(created);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
  },
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  breadcrumbPathText: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActiveText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  venturePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 6,
  },
  ventureAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  venturePillName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 95,
  },
  stageTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stageTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sectionGap: {
    gap: 16,
  },
  pageHeader: {
    gap: 6,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 19,
  },
  inviteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#0F0FBD',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 6,
  },
  inviteBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  readOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
  },
  readOnlyPillText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 17,
  },
  centerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  accentBtn: {
    marginTop: 8,
    backgroundColor: '#FF6B00',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  accentBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  metricsGrid: {
    gap: 10,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  metricIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  metricHint: {
    fontSize: 11,
    color: '#94A3B8',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#64748B',
  },
  noMembersFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
  },
  noMembersText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  accessCard: {
    padding: 16,
    gap: 12,
  },
  accessList: {
    gap: 12,
  },
  accessItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  accessIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessText: {
    flex: 1,
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  accessBold: {
    fontWeight: '800',
    color: '#0F172A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  confirmDesc: {
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
    lineHeight: 19,
  },
  confirmSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 10,
  },
  confirmFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  dangerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
