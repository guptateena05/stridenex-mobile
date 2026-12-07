import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, ChevronDown, Plus, Rocket, Search, X } from 'lucide-react-native';
import {
  createVenture,
  getMasterIndustrySectors,
  type ApiVenture,
} from '@/api/venture.services';
import { useToast } from '@/context/ToastContext';
import { ArchetypeSelectField } from './ArchetypeSelectField';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface DropdownAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SwitcherVentureItem {
  id: string;
  name: string;
  stage?: string;
  sector?: string | null;
  archived?: boolean;
  raw?: ApiVenture;
}

function getInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/* ========================================================================== */
/* 1. Anchored Venture Switcher Dropdown Modal                                */
/* ========================================================================== */

export const VentureSwitcherModal = ({
  visible,
  anchor,
  ventures,
  activeVentureId,
  onClose,
  onSelect,
  onCreateNew,
}: {
  visible: boolean;
  anchor: DropdownAnchor | null;
  ventures: SwitcherVentureItem[];
  activeVentureId?: string | null;
  onClose: () => void;
  onSelect: (venture: SwitcherVentureItem) => void;
  onCreateNew: () => void;
}) => {
  const liveVentures = ventures.filter((v) => !v.archived);
  const displayList = liveVentures.length > 0 ? liveVentures : ventures;

  const dropdownWidth = Math.min(SCREEN_WIDTH - 28, 312);
  const estimatedHeight = Math.min(displayList.length * 56 + 104, 340);

  let left = 14;
  let top = 120;

  if (anchor) {
    left = Math.max(14, Math.min(anchor.x, SCREEN_WIDTH - dropdownWidth - 14));
    const preferredTop = anchor.y + anchor.height + 6;
    if (preferredTop + estimatedHeight <= SCREEN_HEIGHT - 24) {
      top = preferredTop;
    } else if (anchor.y - estimatedHeight - 6 >= 40) {
      top = anchor.y - estimatedHeight - 6;
    } else {
      top = Math.max(48, Math.min(preferredTop, SCREEN_HEIGHT - estimatedHeight - 24));
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.dropdownCard,
            {
              top,
              left,
              width: dropdownWidth,
            },
          ]}
        >
          {/* Header: Your ventures */}
          <View style={styles.dropdownHeader}>
            <Text style={styles.dropdownHeaderLabel}>YOUR VENTURES</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={15} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Independently Scrollable Venture List */}
          <FlatList
            data={displayList}
            keyExtractor={(item) => item.id}
            style={styles.listScroll}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.emptyListText}>No ventures found yet.</Text>
            }
            renderItem={({ item }) => {
              const selected = item.id === activeVentureId;
              const perm = item.raw?.my_permission;
              const isShared = !!Number(item.raw?.is_shared) || (!!perm && perm !== 'Owner');
              const sharedTag = isShared
                ? perm === 'Viewer'
                  ? 'Shared · Read Only'
                  : 'Shared · Editor'
                : null;
              const sub = [sharedTag, item.sector, item.stage].filter(Boolean).join(' · ');
              return (
                <TouchableOpacity
                  style={[styles.ventureRow, selected && styles.ventureRowActive]}
                  onPress={() => {
                    onClose();
                    onSelect(item);
                  }}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.avatarBox,
                      selected && styles.avatarBoxActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarText,
                        selected && styles.avatarTextActive,
                      ]}
                    >
                      {getInitials(item.name)}
                    </Text>
                  </View>

                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text
                      style={[
                        styles.ventureName,
                        selected && styles.ventureNameActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    {sub ? (
                      <Text style={styles.ventureSub} numberOfLines={1}>
                        {sub}
                      </Text>
                    ) : null}
                  </View>

                  {selected && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                </TouchableOpacity>
              );
            }}
          />

          {/* Footer: Create New Venture (matching Web VentureHeader) */}
          <View style={styles.dropdownDivider} />
          <TouchableOpacity
            style={styles.createNewRow}
            onPress={() => {
              onClose();
              onCreateNew();
            }}
            activeOpacity={0.75}
          >
            <Plus size={16} color="#0F0FBD" strokeWidth={2.4} />
            <Text style={styles.createNewText}>Create New Venture</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

/* ========================================================================== */
/* 2. Create New Venture Modal matching Web VentureFormModals.tsx             */
/* ========================================================================== */

export const QuickCreateVentureModal = ({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: (created: ApiVenture) => void | Promise<void>;
}) => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [sector, setSector] = useState('');
  const [archetype, setArchetype] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Industry Sectors from Master API
  const [sectorModalOpen, setSectorModalOpen] = useState(false);
  const [sectors, setSectors] = useState<string[]>([]);
  const [sectorSearch, setSectorSearch] = useState('');
  const [sectorPage, setSectorPage] = useState(1);
  const [hasMoreSectors, setHasMoreSectors] = useState(false);
  const [loadingSectors, setLoadingSectors] = useState(false);

  const loadSectors = useCallback(async (page = 1, search = '', append = false) => {
    try {
      setLoadingSectors(true);
      const res = await getMasterIndustrySectors(page, search);
      const list = res.data || [];
      setSectors((prev) =>
        append ? Array.from(new Set([...prev, ...list])) : list
      );
      setSectorPage(page);
      setHasMoreSectors(!!res.pagination?.has_next);
    } catch {
      // ignore
    } finally {
      setLoadingSectors(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setName('');
      setSector('');
      setArchetype('');
      setDescription('');
      setError(null);
      setSaving(false);
      setSectorModalOpen(false);
      setSectorSearch('');
      if (sectors.length === 0) {
        loadSectors(1, '', false);
      }
    }
  }, [visible, sectors.length, loadSectors]);

  const handleSubmit = async () => {
    const cleanName = name.trim();
    if (!cleanName || saving) return;

    setSaving(true);
    setError(null);
    try {
      const res = await createVenture({
        venture_name: cleanName,
        industry_sector: sector.trim() || null,
        archetype: archetype || null,
        tagline: description.trim() || null,
        stage: 'Discovery',
      });

      const newId =
        res?.name ||
        res?.venture?.name ||
        res?.data?.name ||
        `VEN-${Date.now()}`;

      const createdObj: ApiVenture = {
        name: newId,
        venture_name: cleanName,
        tagline: description.trim() || null,
        student_owner: res?.student_owner || '',
        stage: res?.stage || 'Discovery',
        status: res?.status || 'Active',
        industry_sector: sector.trim() || null,
        archetype: res?.archetype ?? (archetype || null),
        overall_progress: 0,
        my_permission: res?.my_permission ?? 'Owner',
        is_shared: res?.is_shared ?? 0,
      };

      await AsyncStorage.setItem('activeVentureId', newId);
      await AsyncStorage.setItem('activeVentureName', cleanName);
      await AsyncStorage.removeItem(`@stridenex_discovery_${newId}`);
      await AsyncStorage.removeItem(`@stridenex_active_canvas_${newId}`);

      showToast(`${cleanName} created. Let’s discover the idea.`, 'success');
      onClose();
      await onCreated(createdObj);
    } catch (err: any) {
      setError(err?.message || 'Could not create the venture.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (sectorModalOpen) {
          setSectorModalOpen(false);
          return;
        }
        if (!saving) onClose();
      }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.createOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (sectorModalOpen) {
                setSectorModalOpen(false);
              } else if (!saving) {
                onClose();
              }
            }}
          />
          {sectorModalOpen ? (
            <View style={[styles.createCard, { maxHeight: '78%' }]}>
              <View style={styles.createHeader}>
                <Text style={styles.createTitle}>Select Industry Sector</Text>
                <TouchableOpacity onPress={() => setSectorModalOpen(false)}>
                  <X size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={styles.searchBar}>
                <Search size={15} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  value={sectorSearch}
                  onChangeText={(q) => {
                    setSectorSearch(q);
                    loadSectors(1, q, false);
                  }}
                  placeholder="Search sectors..."
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <FlatList
                data={sectors}
                keyExtractor={(s) => s}
                style={{ maxHeight: 320, marginTop: 8 }}
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
                onEndReached={() => {
                  if (hasMoreSectors && !loadingSectors) {
                    loadSectors(sectorPage + 1, sectorSearch, true);
                  }
                }}
                onEndReachedThreshold={0.3}
                ListEmptyComponent={
                  loadingSectors ? (
                    <ActivityIndicator size="small" color="#0F0FBD" style={{ padding: 20 }} />
                  ) : (
                    <Text style={styles.emptyListText}>No sectors matched</Text>
                  )
                }
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.sectorRow,
                      item === sector && styles.ventureRowActive,
                    ]}
                    onPress={() => {
                      setSector(item);
                      setSectorModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.sectorRowText,
                        item === sector && { color: '#0F0FBD', fontWeight: '700' },
                      ]}
                    >
                      {item}
                    </Text>
                    {item === sector && <Check size={16} color="#0F0FBD" />}
                  </TouchableOpacity>
                )}
              />
            </View>
          ) : (
            <View style={styles.createCard}>
              <View style={styles.createHeader}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.createTitle}>Create a new venture</Text>
                  <Text style={styles.createSub}>
                    Give it a working name — you can change everything later.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => !saving && onClose()}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={styles.fieldLabel}>Venture name</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  maxLength={60}
                  placeholder="e.g. DairyConnect"
                  placeholderTextColor="#94A3B8"
                  autoFocus
                />

                <Text style={styles.fieldLabel}>Industry sector</Text>
                <TouchableOpacity
                  style={styles.sectorSelectBtn}
                  onPress={() => {
                    setSectorSearch('');
                    loadSectors(1, '', false);
                    setSectorModalOpen(true);
                  }}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.sectorSelectText,
                      !sector && { color: '#94A3B8' },
                    ]}
                    numberOfLines={1}
                  >
                    {sector || (loadingSectors ? 'Loading sectors…' : 'Select a sector')}
                  </Text>
                  <ChevronDown size={16} color="#64748B" />
                </TouchableOpacity>

                <ArchetypeSelectField value={archetype} onChange={setArchetype} />

                <Text style={styles.fieldLabel}>Tagline (optional)</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={description}
                  onChangeText={setDescription}
                  maxLength={180}
                  multiline
                  textAlignVertical="top"
                  placeholder="What does it do, and for whom?"
                  placeholderTextColor="#94A3B8"
                />

                {error && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}
              </ScrollView>

              <View style={styles.createFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={onClose}
                  disabled={saving}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    (!name.trim() || saving) && { opacity: 0.6 },
                  ]}
                  onPress={handleSubmit}
                  disabled={!name.trim() || saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                  ) : (
                    <Rocket size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                  )}
                  <Text style={styles.submitBtnText}>
                    {saving ? 'Creating…' : 'Create venture'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
  },
  dropdownCard: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 14,
    overflow: 'hidden',
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  dropdownHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#94A3B8',
  },
  listScroll: {
    maxHeight: 236,
  },
  emptyListText: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: 20,
  },
  ventureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  ventureRowActive: {
    backgroundColor: '#EEF2FF',
  },
  avatarBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarBoxActive: {
    backgroundColor: '#0F0FBD',
  },
  avatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  avatarTextActive: {
    color: '#FFFFFF',
  },
  ventureName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  ventureNameActive: {
    fontWeight: '700',
    color: '#0F0FBD',
  },
  ventureSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  createNewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  createNewText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  createOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 18,
  },
  createCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    maxHeight: '86%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
  },
  createHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  createTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  createSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    minHeight: 78,
    paddingTop: 10,
  },
  sectorSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  sectorSelectText: {
    fontSize: 13.5,
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  createFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    marginTop: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
  },
  sectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sectorRowText: {
    fontSize: 13.5,
    color: '#1E293B',
  },
});
