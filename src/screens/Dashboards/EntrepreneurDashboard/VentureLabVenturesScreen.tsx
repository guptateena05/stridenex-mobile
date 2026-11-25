import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  Plus,
  MoreVertical,
  Calendar,
  X,
  Check,
  ChevronDown,
  ChevronLeft,
  Pencil,
  Archive,
  ArchiveRestore,
  Copy,
  ArrowRight,
  FolderSearch
} from 'lucide-react-native';

interface VentureItem {
  id: string;
  name: string;
  sector: string;
  stage: 'Ideation' | 'Validation' | 'Development' | 'Launch Ready';
  progress: number;
  updatedTime: string;
  description: string;
  team: string[];
  archived: boolean;
  isActive?: boolean;
}

const STAGE_BADGE_STYLE: Record<string, { bg: string; text: string; ring: string }> = {
  Ideation: { bg: '#F3E8FF', text: '#6B21A8', ring: '#E9D5FF' },
  Validation: { bg: '#FEF3C7', text: '#92400E', ring: '#FDE68A' },
  Development: { bg: '#DBEAFE', text: '#1E40AF', ring: '#BFDBFE' },
  'Launch Ready': { bg: '#DCFCE7', text: '#166534', ring: '#BBF7D0' },
};

export const VentureLabVenturesScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  // Filter state
  const [filter, setFilter] = useState<'All' | 'Ideation' | 'Validation' | 'Development' | 'Launch Ready'>('All');
  const [showArchived, setShowArchived] = useState(false);

  // Active venture ID
  const [activeVentureId, setActiveVentureId] = useState('v_dairy');

  // Active 3-dots menu
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renamingVenture, setRenamingVenture] = useState<VentureItem | null>(null);
  const [renameText, setRenameText] = useState('');

  // Form states for Create New Venture
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCategory, setFormCategory] = useState('AgriTech');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const categories = ['AgriTech', 'HealthTech', 'E-commerce', 'EdTech', 'FinTech', 'CleanTech', 'General'];

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // 1:1 Seed ventures matching web mockData.ts
  const [ventures, setVentures] = useState<VentureItem[]>([
    {
      id: 'v_dairy',
      name: 'DairyConnect',
      sector: 'AgriTech',
      stage: 'Validation',
      progress: 80,
      updatedTime: 'about 1 hour ago',
      description: 'A simple mobile app that helps small dairy farmers track livestock, milk yield and...',
      team: ['AK', 'SN', 'RR', 'MJ'],
      archived: false,
    },
    {
      id: 'v_meditrack',
      name: 'MediTrack Lite',
      sector: 'HealthTech',
      stage: 'Development',
      progress: 79,
      updatedTime: '1 day ago',
      description: 'Medicine reminders and refill tracking for elderly parents, with alerts for family.',
      team: ['AK', 'ID'],
      archived: false,
    },
    {
      id: 'v_campuskart',
      name: 'CampusKart',
      sector: 'E-commerce',
      stage: 'Ideation',
      progress: 19,
      updatedTime: '3 days ago',
      description: 'Peer-to-peer marketplace for used textbooks and hostel essentials on campus.',
      team: ['AK'],
      archived: false,
    },
    {
      id: 'v_ecopack',
      name: 'EcoPack',
      sector: 'CleanTech',
      stage: 'Ideation',
      progress: 12,
      updatedTime: '3 months ago',
      description: 'Compostable food packaging made from agricultural waste for campus canteens.',
      team: ['AK'],
      archived: true,
    },
  ]);

  // Filtering matching web: pool by archived, then filter by stage
  const pool = ventures.filter((v) => v.archived === showArchived);
  const visible = pool.filter((v) => filter === 'All' || v.stage === filter);
  const countFor = (f: 'All' | 'Ideation' | 'Validation' | 'Development' | 'Launch Ready') =>
    pool.filter((v) => f === 'All' || v.stage === f).length;
  const archivedCount = ventures.filter((v) => v.archived).length;

  const getInitials = (name: string) => {
    return name
      .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const handleOpenVenture = (venture: VentureItem) => {
    setActiveMenuId(null);
    if (venture.archived) {
      setVentures((prev) =>
        prev.map((v) => (v.id === venture.id ? { ...v, archived: false } : v))
      );
    }
    setActiveVentureId(venture.id);
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('ModuleTabs', { screen: 'Overview' });
    } else {
      navigation.navigate('Overview');
    }
  };

  const handleRename = (venture: VentureItem) => {
    setActiveMenuId(null);
    setRenamingVenture(venture);
    setRenameText(venture.name);
    setShowRenameModal(true);
  };

  const handleSaveRename = () => {
    if (!renameText.trim() || !renamingVenture) return;
    setVentures((prev) =>
      prev.map((v) => (v.id === renamingVenture.id ? { ...v, name: renameText.trim() } : v))
    );
    setShowRenameModal(false);
    setRenamingVenture(null);
    showToast(`Renamed to ${renameText.trim()}`);
  };

  const handleDuplicate = (venture: VentureItem) => {
    setActiveMenuId(null);
    const duplicated: VentureItem = {
      ...venture,
      id: `v_${Date.now()}`,
      name: `${venture.name} (Copy)`,
      updatedTime: 'just now',
      archived: false,
    };
    setVentures((prev) => [duplicated, ...prev]);
    showToast(`Duplicated ${venture.name}`);
  };

  const handleArchiveToggle = (venture: VentureItem) => {
    setActiveMenuId(null);
    setVentures((prev) =>
      prev.map((v) => (v.id === venture.id ? { ...v, archived: !v.archived } : v))
    );
    showToast(venture.archived ? `${venture.name} restored` : `${venture.name} archived`);
  };

  const handleCreateVenture = () => {
    if (!formName.trim()) {
      Alert.alert('Required', 'Please enter a venture name.');
      return;
    }
    const name = formName.trim();
    const created: VentureItem = {
      id: `v_${Date.now()}`,
      name,
      sector: formCategory,
      stage: 'Ideation',
      progress: 0,
      updatedTime: 'just now',
      description: formDesc.trim() || 'A new startup venture in discovery stage.',
      team: ['AK'],
      archived: false,
    };
    setVentures([created, ...ventures]);
    setActiveVentureId(created.id);
    setShowCreateModal(false);
    setFormName('');
    setFormDesc('');
    showToast(`Created ${name}`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Breadcrumb & Active Venture Selector matching Web */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs');
              } else {
                navigation.navigate('ModuleTabs');
              }
            }}
          >
            <ChevronLeft size={16} color="#0F172A" />
            <Text style={styles.backBtnText}>Back to StrideNex</Text>
          </TouchableOpacity>

          <View style={styles.breadcrumbPath}>
            <Text style={styles.breadcrumbMuted}>StrideNex / VentureLab / </Text>
            <Text style={styles.breadcrumbActive}>My Ventures</Text>
          </View>
        </View>

        {/* Page Header */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderLeft}>
            <Text style={styles.pageTitle}>My Ventures</Text>
            <Text style={styles.pageSubtitle}>
              Every idea you’re building, at every stage. Switch, duplicate or archive in a click.
            </Text>
          </View>

          {/* Single Orange Accent Button matching Web */}
          <TouchableOpacity
            style={styles.createBtn}
            onPress={() => {
              setActiveMenuId(null);
              setShowCreateModal(true);
            }}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.createBtnText}>Create New Venture</Text>
          </TouchableOpacity>
        </View>

        {/* Filters and Show Archived Row matching Web */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillsContainer}
          >
            {(['All', 'Ideation', 'Validation', 'Development', 'Launch Ready'] as const).map((f) => {
              const isSelected = filter === f;
              const count = countFor(f);
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterPill, isSelected ? styles.filterPillActive : styles.filterPillInactive]}
                  onPress={() => {
                    setFilter(f);
                    setActiveMenuId(null);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                    {f}
                  </Text>
                  <View style={[styles.countBadge, isSelected ? styles.countBadgeActive : styles.countBadgeInactive]}>
                    <Text style={[styles.countBadgeText, isSelected && styles.countBadgeTextActive]}>
                      {count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Show Archived Checkbox matching Web */}
          <TouchableOpacity
            style={styles.archivedToggle}
            onPress={() => {
              setShowArchived(!showArchived);
              setActiveMenuId(null);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.checkboxBox, showArchived && styles.checkboxBoxChecked]}>
              {showArchived && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
            </View>
            <Archive size={15} color="#64748B" />
            <Text style={styles.archivedToggleText}>Show archived ({archivedCount})</Text>
          </TouchableOpacity>
        </View>

        {/* Empty State */}
        {visible.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <FolderSearch size={28} color="#64748B" />
            </View>
            <Text style={styles.emptyTitle}>
              {showArchived ? "No archived ventures here" : filter === "All" ? "No ventures yet" : `No ventures in ${filter}`}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filter === "All"
                ? "Every big company started as a small idea. Create your first venture to begin."
                : `None of your ${showArchived ? "archived " : ""}ventures are at the ${filter} stage yet.`}
            </Text>
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => setShowCreateModal(true)}
              activeOpacity={0.85}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.createBtnText}>Create New Venture</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Cards Grid */
          <View style={styles.cardsGrid}>
            {visible.map((v) => {
              const isActive = v.id === activeVentureId;
              const isMenuOpen = activeMenuId === v.id;
              const stageStyle = STAGE_BADGE_STYLE[v.stage] || STAGE_BADGE_STYLE.Ideation;
              const isProgressHigh = v.progress >= 70;

              return (
                <View
                  key={v.id}
                  style={[
                    styles.ventureCard,
                    isActive && styles.ventureCardActive,
                    v.archived && styles.ventureCardArchived,
                  ]}
                >
                  {/* Top Header Row */}
                  <View style={styles.cardHeader}>
                    {/* Left Icon: Initial Square with Blue Gradient look */}
                    <View style={styles.initialBox}>
                      <Text style={styles.initialText}>{getInitials(v.name)}</Text>
                    </View>

                    {/* Middle: Title, Active tag, Badges */}
                    <View style={styles.cardHeaderMeta}>
                      <View style={styles.titleRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{v.name}</Text>
                        {isActive && <Text style={styles.activeTag}>ACTIVE</Text>}
                      </View>
                      <View style={styles.badgeRow}>
                        <View style={styles.sectorBadge}>
                          <Text style={styles.sectorBadgeText}>{v.sector}</Text>
                        </View>
                        <View style={[styles.stageBadge, { backgroundColor: stageStyle.bg, borderColor: stageStyle.ring }]}>
                          <Text style={[styles.stageBadgeText, { color: stageStyle.text }]}>{v.stage}</Text>
                        </View>
                        {v.archived && (
                          <View style={styles.archivedBadge}>
                            <Text style={styles.archivedBadgeText}>Archived</Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* 3-dots Menu Button */}
                    <TouchableOpacity
                      style={styles.dotsBtn}
                      onPress={() => setActiveMenuId(isMenuOpen ? null : v.id)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                      <MoreVertical size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  {/* 3-dots Dropdown Menu matching Web */}
                  {isMenuOpen && (
                    <View style={styles.dropdownMenu}>
                      <TouchableOpacity style={styles.dropdownItem} onPress={() => handleRename(v)}>
                        <Pencil size={14} color="#0F172A" style={{ marginRight: 8 }} />
                        <Text style={styles.dropdownItemText}>Rename</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.dropdownItem} onPress={() => handleDuplicate(v)}>
                        <Copy size={14} color="#0F172A" style={{ marginRight: 8 }} />
                        <Text style={styles.dropdownItemText}>Duplicate</Text>
                      </TouchableOpacity>
                      <View style={styles.dropdownDivider} />
                      <TouchableOpacity
                        style={[styles.dropdownItem, { borderBottomWidth: 0 }]}
                        onPress={() => handleArchiveToggle(v)}
                      >
                        {v.archived ? (
                          <>
                            <ArchiveRestore size={14} color="#0F172A" style={{ marginRight: 8 }} />
                            <Text style={styles.dropdownItemText}>Restore</Text>
                          </>
                        ) : (
                          <>
                            <Archive size={14} color="#DC2626" style={{ marginRight: 8 }} />
                            <Text style={[styles.dropdownItemText, { color: '#DC2626' }]}>Archive</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Description (2 lines clamp) */}
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {v.description}
                  </Text>

                  {/* Progress Row */}
                  <View style={styles.progressContainer}>
                    <View style={styles.progressLabelRow}>
                      <Text style={styles.progressLabel}>Venture progress</Text>
                      <Text style={styles.progressValue}>{v.progress}%</Text>
                    </View>
                    <View style={styles.progressBarTrack}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${v.progress}%`,
                            backgroundColor: isProgressHigh ? '#10B981' : '#0F0FBD',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Timestamp with Calendar icon matching Web */}
                  <View style={styles.timestampRow}>
                    <Calendar size={13} color="#64748B" style={{ marginRight: 5 }} />
                    <Text style={styles.timestampText}>Updated {v.updatedTime}</Text>
                  </View>

                  {/* Footer: Team Avatars Stack & Open Venture Button */}
                  <View style={styles.cardFooter}>
                    <View style={styles.avatarStack}>
                      {v.team.map((initials, idx) => (
                        <View
                          key={idx}
                          style={[
                            styles.avatarCircle,
                            { marginLeft: idx > 0 ? -8 : 0, zIndex: 10 - idx },
                          ]}
                        >
                          <Text style={styles.avatarText}>{initials}</Text>
                        </View>
                      ))}
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.openVentureBtn,
                        isActive ? styles.openVentureBtnActive : styles.openVentureBtnInactive,
                      ]}
                      onPress={() => handleOpenVenture(v)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.openVentureBtnText,
                          isActive ? styles.openVentureBtnTextActive : styles.openVentureBtnTextInactive,
                        ]}
                      >
                        Open Venture
                      </Text>
                      <ArrowRight size={14} color={isActive ? '#FFFFFF' : '#0F172A'} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Floating Toast */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Check size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* CREATE NEW VENTURE MODAL matching Web */}
      <Modal visible={showCreateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Create New Venture</Text>
                <Text style={styles.modalSubtitle}>Give your venture a name and a clear starting problem.</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCreateModal(false)} style={{ padding: 4 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Venture name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. FarmFlow"
              placeholderTextColor="#94A3B8"
              value={formName}
              onChangeText={setFormName}
            />

            <Text style={styles.inputLabel}>Description</Text>
            <TextInput
              style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
              placeholder="What problem will your venture solve?"
              placeholderTextColor="#94A3B8"
              multiline
              value={formDesc}
              onChangeText={setFormDesc}
            />

            <Text style={styles.inputLabel}>Category</Text>
            <TouchableOpacity
              style={styles.categoryPickerBtn}
              onPress={() => setShowCategoryPicker(!showCategoryPicker)}
            >
              <Text style={styles.categoryPickerText}>{formCategory}</Text>
              <ChevronDown size={16} color="#64748B" />
            </TouchableOpacity>

            {showCategoryPicker && (
              <View style={styles.categoryDropdown}>
                {categories.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={styles.categoryOption}
                    onPress={() => {
                      setFormCategory(c);
                      setShowCategoryPicker(false);
                    }}
                  >
                    <Text style={[styles.categoryOptionText, formCategory === c && { color: '#0F0FBD', fontWeight: '700' }]}>
                      {c}
                    </Text>
                    {formCategory === c && <Check size={14} color="#0F0FBD" />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCreateModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateVenture}>
                <Text style={styles.submitBtnText}>Create Venture</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* RENAME MODAL matching Web */}
      <Modal visible={showRenameModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Rename Venture</Text>
                <Text style={styles.modalSubtitle}>Change the display name of this venture.</Text>
              </View>
              <TouchableOpacity onPress={() => setShowRenameModal(false)} style={{ padding: 4 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              value={renameText}
              onChangeText={setRenameText}
              placeholder="Venture name..."
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowRenameModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleSaveRename}>
                <Text style={styles.submitBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  topBar: {
    marginBottom: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  breadcrumbPath: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbMuted: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActive: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '700',
  },
  pageHeader: {
    marginBottom: 16,
  },
  pageHeaderLeft: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  createBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  filterSection: {
    marginBottom: 16,
    gap: 10,
  },
  filterPillsContainer: {
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
  },
  filterPillActive: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  filterPillInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  countBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  countBadgeInactive: {
    backgroundColor: '#F1F5F9',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  countBadgeTextActive: {
    color: '#FFFFFF',
  },
  archivedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxBoxChecked: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  archivedToggleText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 30,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  cardsGrid: {
    gap: 14,
  },
  ventureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  ventureCardActive: {
    borderColor: '#C7D2FE',
    borderWidth: 2,
  },
  ventureCardArchived: {
    opacity: 0.75,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  initialBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  cardHeaderMeta: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F0FBD',
    letterSpacing: 0.5,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  sectorBadge: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  sectorBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  stageBadge: {
    borderWidth: 1,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  archivedBadge: {
    backgroundColor: '#1E293B',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  archivedBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  dotsBtn: {
    padding: 4,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 50,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 100,
    width: 140,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  dropdownItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  cardDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginTop: 10,
  },
  progressContainer: {
    marginTop: 12,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  timestampText: {
    fontSize: 12,
    color: '#64748B',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0F0FBD',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  openVentureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  openVentureBtnActive: {
    backgroundColor: '#0F0FBD',
  },
  openVentureBtnInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  openVentureBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  openVentureBtnTextActive: {
    color: '#FFFFFF',
  },
  openVentureBtnTextInactive: {
    color: '#0F172A',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    marginTop: 8,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  categoryPickerBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  categoryPickerText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  categoryDropdown: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  categoryOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  categoryOptionText: {
    fontSize: 13,
    color: '#334155',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  submitBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
