import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  AppState,
  Clipboard,
  KeyboardAvoidingView,
  Share,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Dirs, FileSystem } from 'react-native-file-access';
import { typography } from '@/theme/typography';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  Sparkles,
  Camera,
  Download,
  Play,
  ArrowRight,
  CheckCircle2,
  Circle,
  History,
  ChevronDown,
  Check,
  StickyNote,
  FlaskConical,
  BadgeCheck,
  Eye,
  PlayCircle,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  Unlink,
  X,
  Users,
  Gift,
  Megaphone,
  HeartHandshake,
  IndianRupee,
  Boxes,
  Wrench,
  Handshake,
  Receipt,
  AlertTriangle,
  FileText,
  Printer,
  Copy,
  Share2,
} from 'lucide-react-native';
import { useToast } from '../../../context/ToastContext';
import { getVentures, getVentureDetails, ApiVenture } from '../../../api/venture.services';
import { teamService, toPermission } from '../../../api/team.services';
import {
  PendingInvitesBanner,
  ReadOnlyAccessBanner,
} from '../../../components/venturelab/shared/VentureBanners';
import {
  canvasService,
  type BMCBlockProgress,
  type BlockStatus,
  type CanvasNote,
  type CanvasNoteBlocks,
  type CanvasVersionSummary,
  type ActiveCanvasData,
} from '../../../api/canvas.services';
import { generateBmcPdfBase64 } from '../../../utils/bmcPdfGenerator';
import {
  VentureSwitcherModal,
  QuickCreateVentureModal,
  DropdownAnchor,
} from '../../../components/venturelab/shared/VentureSwitcherModal';
import { VentureEmptyState } from '../../../components/venturelab/shared/VentureEmptyState';

export type BmcBlockId = 'cs' | 'vp' | 'ch' | 'cr' | 'rs' | 'kr' | 'ka' | 'kp' | 'co';

export interface BmcBlockMeta {
  id: BmcBlockId;
  number: number;
  name: string;
  shortName: string;
  description: string;
  placeholder: string;
  icon: any;
  accent: {
    strip: string;
    iconBg: string;
    iconColor: string;
    badgeBg: string;
    badgeText: string;
  };
}

export const BMC_BLOCKS: Record<BmcBlockId, BmcBlockMeta> = {
  cs: {
    id: 'cs',
    number: 1,
    name: 'Customer Segments',
    shortName: 'Customers',
    description: 'The groups of people or organisations you aim to reach and serve.',
    placeholder: 'e.g. Small dairy farmers with 5–20 cattle',
    icon: Users,
    accent: {
      strip: '#059669',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
      badgeBg: '#D1FAE5',
      badgeText: '#065F46',
    },
  },
  vp: {
    id: 'vp',
    number: 2,
    name: 'Value Propositions',
    shortName: 'Value',
    description: 'The bundle of products and services that create value for each segment.',
    placeholder: 'e.g. Never miss a vaccination date again',
    icon: Gift,
    accent: {
      strip: '#C2410C',
      iconBg: '#FFF7ED',
      iconColor: '#C2410C',
      badgeBg: '#FFEDD5',
      badgeText: '#9A3412',
    },
  },
  ch: {
    id: 'ch',
    number: 3,
    name: 'Channels',
    shortName: 'Channels',
    description: 'How you communicate with and reach your customers to deliver value.',
    placeholder: 'e.g. Village dairy cooperative meetings',
    icon: Megaphone,
    accent: {
      strip: '#059669',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
      badgeBg: '#D1FAE5',
      badgeText: '#065F46',
    },
  },
  cr: {
    id: 'cr',
    number: 4,
    name: 'Customer Relationships',
    shortName: 'Relationships',
    description: 'The type of relationship you establish with each customer segment.',
    placeholder: 'e.g. Weekly SMS reminders with a human helpline',
    icon: HeartHandshake,
    accent: {
      strip: '#059669',
      iconBg: '#ECFDF5',
      iconColor: '#047857',
      badgeBg: '#D1FAE5',
      badgeText: '#065F46',
    },
  },
  rs: {
    id: 'rs',
    number: 5,
    name: 'Revenue Streams',
    shortName: 'Revenue',
    description: 'The cash your venture generates from each customer segment.',
    placeholder: 'e.g. ₹99/month per farm',
    icon: IndianRupee,
    accent: {
      strip: '#0F0FBD',
      iconBg: '#EEF2FF',
      iconColor: '#0F0FBD',
      badgeBg: '#E0E7FF',
      badgeText: '#3730A3',
    },
  },
  kr: {
    id: 'kr',
    number: 6,
    name: 'Key Resources',
    shortName: 'Resources',
    description: 'The most important assets required to make the business model work.',
    placeholder: 'e.g. Offline-first Android app',
    icon: Boxes,
    accent: {
      strip: '#4F46E5',
      iconBg: '#EEF2FF',
      iconColor: '#4338CA',
      badgeBg: '#E0E7FF',
      badgeText: '#3730A3',
    },
  },
  ka: {
    id: 'ka',
    number: 7,
    name: 'Key Activities',
    shortName: 'Activities',
    description: 'The most important things your venture must do to deliver value.',
    placeholder: 'e.g. Onboarding farmers in person',
    icon: Wrench,
    accent: {
      strip: '#4F46E5',
      iconBg: '#EEF2FF',
      iconColor: '#4338CA',
      badgeBg: '#E0E7FF',
      badgeText: '#3730A3',
    },
  },
  kp: {
    id: 'kp',
    number: 8,
    name: 'Key Partners',
    shortName: 'Partners',
    description: 'The network of suppliers and partners that make the business model work.',
    placeholder: 'e.g. District veterinary office',
    icon: Handshake,
    accent: {
      strip: '#4F46E5',
      iconBg: '#EEF2FF',
      iconColor: '#4338CA',
      badgeBg: '#E0E7FF',
      badgeText: '#3730A3',
    },
  },
  co: {
    id: 'co',
    number: 9,
    name: 'Cost Structure',
    shortName: 'Costs',
    description: 'All the costs incurred to operate the business model.',
    placeholder: 'e.g. ₹8,000/month cloud + SMS',
    icon: Receipt,
    accent: {
      strip: '#475569',
      iconBg: '#F1F5F9',
      iconColor: '#334155',
      badgeBg: '#E2E8F0',
      badgeText: '#1E293B',
    },
  },
};

/** Storytelling order used by discovery matching Web */
export const BMC_STORY_ORDER: BmcBlockId[] = ['cs', 'vp', 'ch', 'cr', 'rs', 'kr', 'ka', 'kp', 'co'];

/** Canvas sequence matching Web: Key Partners, Key Activities, Key Resources, Value Propositions, Customer Relationships, Channels, Customer Segments, Cost Structure, Revenue Streams */
export const BMC_CANVAS_ORDER: BmcBlockId[] = [
  'kp', // Key Partners
  'ka', // Key Activities
  'kr', // Key Resources
  'vp', // Value Propositions
  'cr', // Customer Relationships
  'ch', // Channels
  'cs', // Customer Segments
  'co', // Cost Structure
  'rs', // Revenue Streams
];

const BLOCK_IDS = Object.keys(BMC_BLOCKS) as BmcBlockId[];

const BMC_NAME_ALIASES: Record<string, BmcBlockId> = {
  'key partnerships': 'kp',
  'key partners': 'kp',
  'value proposition': 'vp',
  'value propositions': 'vp',
  'customer segment': 'cs',
  'customer segments': 'cs',
  'revenue stream': 'rs',
  'revenue streams': 'rs',
  'cost structures': 'co',
  'cost structure': 'co',
  'key activity': 'ka',
  'key activities': 'ka',
  'key resource': 'kr',
  'key resources': 'kr',
  'customer relationship': 'cr',
  'customer relationships': 'cr',
  'channel': 'ch',
  'channels': 'ch',
};

export function bmcBlockIdByName(name: string | null | undefined): BmcBlockId | null {
  const n = (name ?? '').trim().toLowerCase();
  return (
    BLOCK_IDS.find((id) => BMC_BLOCKS[id].name.toLowerCase() === n) ??
    BMC_NAME_ALIASES[n] ??
    null
  );
}

const DEFAULT_BLOCK_NAME: Record<BmcBlockId, string> = {
  cs: 'Customer Segments',
  vp: 'Value Propositions',
  ch: 'Channels',
  cr: 'Customer Relationships',
  rs: 'Revenue Streams',
  kr: 'Key Resources',
  ka: 'Key Activities',
  kp: 'Key Partnerships',
  co: 'Cost Structure',
};

export type NotesByBlock = Record<BmcBlockId, CanvasNote[]>;

const emptyNotes = (): NotesByBlock =>
  Object.fromEntries(BLOCK_IDS.map((id) => [id, []])) as unknown as NotesByBlock;

function groupNotes(blocks: CanvasNoteBlocks): {
  notes: NotesByBlock;
  names: Partial<Record<BmcBlockId, string>>;
} {
  const notes = emptyNotes();
  const names: Partial<Record<BmcBlockId, string>> = {};
  for (const [name, rows] of Object.entries(blocks || {})) {
    const id = bmcBlockIdByName(name);
    if (!id) continue;
    names[id] = name;
    notes[id].push(...rows);
  }
  return { notes, names };
}

const vLabel = (v?: { version_label?: string; version_number?: number } | null) =>
  `v${v?.version_label || v?.version_number || '1'}`;

const safeDate = (iso?: string) => {
  if (!iso) return '';
  return iso.split(' ')[0] || '';
};

function validationCopy(pct: number, total: number) {
  if (total === 0) return 'Add notes to start building your model';
  if (pct === 0) return 'Everything is still a guess. Go talk to real users!';
  if (pct < 40) return 'Nice start: keep testing your assumptions';
  if (pct < 80) return 'Your model is getting real';
  if (pct < 100) return 'Almost fully validated 🔥';
  return 'Fully validated. Ship it! 🚀';
}

const getStageTagStyles = (stage?: string) => {
  switch (stage) {
    case 'Story':
    case 'Validation':
      return { bg: '#FEF3C7', text: '#B45309' };
    case 'Ideation':
      return { bg: '#F3E8FF', text: '#6B21A8' };
    case 'Development':
    case 'Canvas':
      return { bg: '#DBEAFE', text: '#1E40AF' };
    case 'Launch':
    case 'Launch Ready':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'Discovery':
    default:
      return { bg: '#F5F3FF', text: '#7C3AED' };
  }
};

export const BusinessModelCanvasScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { showToast } = useToast();

  // Ventures
  const [ventures, setVentures] = useState<ApiVenture[]>([]);
  const [activeVenture, setActiveVenture] = useState<ApiVenture | null>(null);
  const [invitationsCount, setInvitationsCount] = useState(0);
  const [showVenturePicker, setShowVenturePicker] = useState(false);
  const [dropdownAnchor, setDropdownAnchor] = useState<DropdownAnchor | null>(null);
  const [showCreateVenture, setShowCreateVenture] = useState(false);
  const ventureTriggerRef = useRef<View>(null);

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

  // Active Canvas State
  const [canvasData, setCanvasData] = useState<ActiveCanvasData | null>(null);
  const [notes, setNotes] = useState<NotesByBlock>(emptyNotes());
  const [backendBlockNames, setBackendBlockNames] = useState<Partial<Record<BmcBlockId, string>>>({});
  const [versions, setVersions] = useState<CanvasVersionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Historical Viewing State (Read-Only)
  const [viewingVersion, setViewingVersion] = useState<CanvasVersionSummary | null>(null);
  const [viewingNotes, setViewingNotes] = useState<NotesByBlock | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [showVersionDropdown, setShowVersionDropdown] = useState(false);

  // Modals
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotNote, setSnapshotNote] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'text' | 'pdf'>('text');
  const [exportingFile, setExportingFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progressModal, setProgressModal] = useState<{
    blockName: string;
    progress: BMCBlockProgress;
  } | null>(null);

  // Delete Note Confirmation Modal
  const [pendingDelete, setPendingDelete] = useState<{ block: BmcBlockId; note: CanvasNote } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Inline Note Form per Block
  const [addingBlockId, setAddingBlockId] = useState<BmcBlockId | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftIsAssumption, setDraftIsAssumption] = useState(true);
  const [addingBusy, setAddingBusy] = useState(false);

  // Inline Editing Note
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingBusy, setEditingBusy] = useState(false);

  // Replay Reveal Animation
  const [revealCount, setRevealCount] = useState<number | null>(null);
  const revealTimer = useRef<any>(null);

  const isFetchingRef = useRef(false);

  // Calculate shown notes (viewing historical or active live)
  const shownNotes = viewingNotes ?? notes;

  // Linked-milestone progress per block (live canvas only)
  const progressByBlock = useMemo(() => {
    const out: Partial<Record<BmcBlockId, BMCBlockProgress>> = {};
    for (const [blockName, p] of Object.entries(canvasData?.block_progress ?? {})) {
      const id = bmcBlockIdByName(blockName);
      if (id) out[id] = p;
    }
    return out;
  }, [canvasData?.block_progress]);

  // Counts & Validation Meter
  const counts = useMemo(() => {
    const all = BLOCK_IDS.flatMap((id) => shownNotes[id] || []);
    const assumptions = all.filter((n) => n.is_assumption).length;
    const validated = all.length - assumptions;
    const total = all.length;
    const pct = total ? Math.round((validated / total) * 100) : 0;
    return { total, assumptions, validated, pct };
  }, [shownNotes]);

  // Active version label
  const activeVersion = versions.find((v) => v.is_active);
  const activeLabel = activeVersion
    ? vLabel(activeVersion)
    : canvasData
    ? vLabel({ version_label: canvasData.version_label, version_number: canvasData.version_number })
    : 'v1';

  // Load Canvas & Versions for Venture
  const loadCanvasForVenture = useCallback(async (ventureId: string) => {
    if (!ventureId) return;
    try {
      setLoading(true);
      setError(null);
      const [canvasRes, versionsRes] = await Promise.all([
        canvasService.getActiveCanvas(ventureId),
        canvasService.getCanvasVersions(ventureId),
      ]);

      setCanvasData(canvasRes);
      const { notes: groupedNotes, names } = groupNotes(canvasRes.blocks);
      setNotes(groupedNotes);
      setBackendBlockNames(names);
      setVersions(versionsRes);
      setViewingVersion(null);
      setViewingNotes(null);
    } catch (err: any) {
      console.warn('Error fetching active canvas:', err);
      setError(err?.message || 'Could not load active canvas');
    } finally {
      setLoading(false);
    }
  }, []);

  // Screen Initialization
  const initialize = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      setLoading(true);
      setError(null);
      const [resp, invites] = await Promise.all([
        getVentures(),
        teamService.getMyInvitations().catch(() => []),
      ]);
      setInvitationsCount(invites.length);
      let targetId = route?.params?.ventureId || (await AsyncStorage.getItem('activeVentureId'));

      if (Array.isArray(resp) && resp.length > 0) {
        setVentures(resp);
        const matched =
          resp.find((v: ApiVenture) => v.name === targetId) ||
          resp.find((v: ApiVenture) => v.status !== 'Archived') ||
          resp[0];
        targetId = matched.name;
        setActiveVenture(matched);
        await AsyncStorage.setItem('activeVentureId', matched.name);
        await AsyncStorage.setItem('activeVentureName', matched.venture_name || matched.name);

        await loadCanvasForVenture(targetId);
        // Sync venture details silently (get_active_canvas / editing can update stage & permission)
        getVentureDetails(targetId)
          .then((d) => {
            if (d?.name) {
              setActiveVenture((prev) => (prev && prev.name === d.name ? { ...prev, ...d } : prev));
            }
          })
          .catch(() => {});
        if (route?.params?.triggerReveal) {
          navigation.setParams?.({ triggerReveal: false });
          if (revealTimer.current) clearInterval(revealTimer.current);
          setRevealCount(0);
          let n = 0;
          revealTimer.current = setInterval(() => {
            n += 1;
            setRevealCount(n);
            if (n >= BMC_STORY_ORDER.length) {
              if (revealTimer.current) clearInterval(revealTimer.current);
              setTimeout(() => setRevealCount(null), 450);
            }
          }, 260);
        }
      } else {
        setVentures([]);
        setActiveVenture(null);
        setCanvasData(null);
        setLoading(false);
        await AsyncStorage.multiRemove(['activeVentureId', 'activeVentureName']).catch(() => {});
      }
    } catch (err: any) {
      console.warn('Error initializing Canvas screen:', err);
      setError(err?.message || 'Couldn’t load your ventures');
      setLoading(false);
    } finally {
      isFetchingRef.current = false;
    }
  }, [route?.params?.ventureId, route?.params?.triggerReveal, navigation, loadCanvasForVenture]);

  useFocusEffect(
    useCallback(() => {
      initialize();
    }, [initialize])
  );

  // Refresh live block_progress whenever the app returns to foreground while viewing BMC
  useEffect(() => {
    const ventureId = activeVenture?.name;
    if (!ventureId) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      canvasService
        .getActiveCanvas(ventureId)
        .then((fresh) => {
          setCanvasData((prev) =>
            prev && prev.venture === ventureId
              ? { ...prev, block_progress: fresh.block_progress }
              : prev
          );
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [activeVenture?.name]);

  // Switch Venture
  const handleSelectVenture = async (ven: ApiVenture) => {
    setShowVenturePicker(false);
    setProgressModal(null);
    setActiveVenture(ven);
    await AsyncStorage.setItem('activeVentureId', ven.name);
    await AsyncStorage.setItem('activeVentureName', ven.venture_name || ven.name);
    showToast(`Active venture: "${ven.venture_name || ven.name}"`, 'info');
    await loadCanvasForVenture(ven.name);
  };

  /* ---------------- Note Actions matching Web ---------------- */

  const canEdit = toPermission(activeVenture?.my_permission) !== 'Viewer';
  const isReadOnly = !canEdit;
  const isCanvasReadOnly = !!viewingVersion || !canEdit;

  // 1. Add Note (API 2)
  const handleAddNote = async (block: BmcBlockId) => {
    const clean = draftText.trim();
    if (!activeVenture || !canEdit || !clean || addingBusy) return;

    setAddingBusy(true);
    try {
      const note = await canvasService.addCanvasItem({
        venture: activeVenture.name,
        block_name: backendBlockNames[block] ?? DEFAULT_BLOCK_NAME[block],
        item_text: clean,
        is_assumption: draftIsAssumption ? 1 : 0,
      });

      if (note) {
        setNotes((prev) => ({
          ...prev,
          [block]: [...prev[block], note],
        }));
      } else {
        await loadCanvasForVenture(activeVenture.name);
      }
      setDraftText('');
      showToast(`Note added to ${BMC_BLOCKS[block].name}`, 'success');
      getVentureDetails(activeVenture.name)
        .then((d) => {
          if (d?.name) {
            setActiveVenture((prev) => (prev && prev.name === d.name ? { ...prev, ...d } : prev));
          }
        })
        .catch(() => {});
    } catch (err: any) {
      showToast(`Couldn’t add note: ${err?.message || 'Error'}`, 'error');
    } finally {
      setAddingBusy(false);
    }
  };

  // 2. Update Note Text (API 3)
  const handleSaveNoteText = async (block: BmcBlockId, note: CanvasNote) => {
    const clean = editingText.trim();
    if (!activeVenture || !canEdit || !clean || clean === note.item_text) {
      setEditingNoteId(null);
      return;
    }

    setEditingBusy(true);
    try {
      // Optimistic update
      setNotes((prev) => ({
        ...prev,
        [block]: prev[block].map((x) => (x.row_id === note.row_id ? { ...x, item_text: clean } : x)),
      }));

      await canvasService.updateCanvasItem({
        venture: activeVenture.name,
        row_id: note.row_id,
        item_text: clean,
      });
      setEditingNoteId(null);
      showToast('Note updated', 'success');
    } catch (err: any) {
      // Rollback
      setNotes((prev) => ({
        ...prev,
        [block]: prev[block].map((x) => (x.row_id === note.row_id ? { ...x, item_text: note.item_text } : x)),
      }));
      showToast(`Couldn’t save note: ${err?.message || 'Error'}`, 'error');
    } finally {
      setEditingBusy(false);
    }
  };

  // 3. Toggle Assumption (API 3)
  const handleToggleAssumption = async (block: BmcBlockId, note: CanvasNote) => {
    if (!activeVenture || !canEdit) return;
    const nextAssumption = note.is_assumption ? 0 : 1;

    // Optimistic update
    setNotes((prev) => ({
      ...prev,
      [block]: prev[block].map((x) =>
        x.row_id === note.row_id ? { ...x, is_assumption: nextAssumption } : x
      ),
    }));

    try {
      await canvasService.updateCanvasItem({
        venture: activeVenture.name,
        row_id: note.row_id,
        is_assumption: nextAssumption,
      });
      showToast(nextAssumption ? 'Marked as assumption' : 'Marked as validated', 'info');
    } catch (err: any) {
      // Rollback
      setNotes((prev) => ({
        ...prev,
        [block]: prev[block].map((x) =>
          x.row_id === note.row_id ? { ...x, is_assumption: note.is_assumption } : x
        ),
      }));
      showToast(`Couldn’t update note: ${err?.message || 'Error'}`, 'error');
    }
  };

  // Restore a deleted note (Web useCanvas.ts restoreNote parity: backend has no un-delete, so re-add at original index)
  const handleRestoreNote = async (ventureId: string, block: BmcBlockId, note: CanvasNote, index: number) => {
    try {
      const restored = await canvasService.addCanvasItem({
        venture: ventureId,
        block_name: backendBlockNames[block] ?? DEFAULT_BLOCK_NAME[block],
        item_text: note.item_text,
        is_assumption: note.is_assumption ? 1 : 0,
      });

      if (!restored) {
        await loadCanvasForVenture(ventureId);
      } else {
        setNotes((prev) => {
          const list = prev[block].filter((x) => x.row_id !== restored.row_id);
          const pos = Math.min(Math.max(index, 0), list.length);
          list.splice(pos, 0, restored);
          return { ...prev, [block]: list };
        });
      }
      showToast('Note restored', 'success');
      getVentureDetails(ventureId)
        .then((d) => {
          if (d?.name) {
            setActiveVenture((prev) => (prev && prev.name === d.name ? { ...prev, ...d } : prev));
          }
        })
        .catch(() => {});
    } catch (err: any) {
      showToast(`Couldn’t restore the note: ${err?.message || 'Error'}`, 'error');
    }
  };

  // 4. Delete Note (API 4)
  const handleConfirmDelete = async () => {
    if (!activeVenture || !canEdit || !pendingDelete) return;
    const ventureId = activeVenture.name;
    const { block, note } = pendingDelete;
    const index = notes[block].findIndex((x) => x.row_id === note.row_id);

    setDeleting(true);
    // Optimistic remove
    setNotes((prev) => ({
      ...prev,
      [block]: prev[block].filter((x) => x.row_id !== note.row_id),
    }));

    try {
      await canvasService.deleteCanvasItem(ventureId, note.row_id);
      setPendingDelete(null);
      getVentureDetails(ventureId)
        .then((d) => {
          if (d?.name) {
            setActiveVenture((prev) => (prev && prev.name === d.name ? { ...prev, ...d } : prev));
          }
        })
        .catch(() => {});
      showToast('Note deleted', 'success', {
        duration: 8000,
        action: {
          label: 'Undo',
          onPress: () => {
            void handleRestoreNote(ventureId, block, note, index);
          },
        },
      });
    } catch (err: any) {
      // Rollback
      setNotes((prev) => {
        const list = [...prev[block]];
        list.splice(index < 0 ? list.length : index, 0, note);
        return { ...prev, [block]: list };
      });
      showToast(`Couldn’t delete note: ${err?.message || 'Error'}`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  /* ---------------- Versions matching Web ---------------- */

  // 5. Save Snapshot (API 5)
  const handleSaveSnapshot = async () => {
    if (!activeVenture || !canEdit) return;
    setBusy(true);
    try {
      await canvasService.saveCanvasVersion(activeVenture.name, snapshotNote.trim() || undefined);
      showToast('Snapshot saved', 'success');
      setSnapshotOpen(false);
      setSnapshotNote('');
      await loadCanvasForVenture(activeVenture.name);
    } catch (err: any) {
      showToast(`Couldn’t save snapshot: ${err?.message || 'Error'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  // 6. View Historical Version (API 7)
  const handleOpenVersion = async (v: CanvasVersionSummary) => {
    setShowVersionDropdown(false);
    if (v.is_active) {
      setViewingVersion(null);
      setViewingNotes(null);
      return;
    }

    setViewLoading(true);
    try {
      const data = await canvasService.getCanvasVersion(v.name);
      setViewingVersion(v);
      setViewingNotes(groupNotes(data.blocks).notes);
      showToast(`Viewing ${vLabel(v)} (Read-Only)`, 'info');
    } catch (err: any) {
      showToast(`Couldn’t open ${vLabel(v)}: ${err?.message || 'Error'}`, 'error');
    } finally {
      setViewLoading(false);
    }
  };

  // 7. Restore Historical Version (API 8)
  const handleRestoreVersion = async () => {
    if (!activeVenture || !canEdit || !viewingVersion) return;
    setBusy(true);
    try {
      await canvasService.restoreCanvasVersion(
        viewingVersion.name,
        `Restored from ${vLabel(viewingVersion)}`
      );
      showToast(`${vLabel(viewingVersion)} restored as active canvas`, 'success');
      setRestoreOpen(false);
      setViewingVersion(null);
      setViewingNotes(null);
      await loadCanvasForVenture(activeVenture.name);
    } catch (err: any) {
      showToast(`Couldn’t restore: ${err?.message || 'Error'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- Replay Reveal Animation ---------------- */
  const handleReplayReveal = () => {
    if (revealTimer.current) clearInterval(revealTimer.current);
    showToast('Replaying story reveal 1 → 9', 'info');
    setRevealCount(0);
    let n = 0;
    revealTimer.current = setInterval(() => {
      n += 1;
      setRevealCount(n);
      if (n >= BMC_STORY_ORDER.length) {
        clearInterval(revealTimer.current);
        setTimeout(() => setRevealCount(null), 450);
      }
    }, 280);
  };

  useEffect(() => {
    return () => {
      if (revealTimer.current) clearInterval(revealTimer.current);
    };
  }, []);

  const exportVentureName = activeVenture?.venture_name || 'Venture';
  const exportVersionLabel = viewingVersion ? vLabel(viewingVersion) : activeLabel;
  const exportFileBase = `${exportVentureName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-bmc-${exportVersionLabel}`;

  // Export Plain Text matching Web canvasToText
  const exportText = useMemo(() => {
    const lines = [
      `${exportVentureName} (${exportVersionLabel}) — Business Model Canvas`,
      ''.padEnd(40, '='),
      '',
    ];
    BMC_CANVAS_ORDER.forEach((id) => {
      const meta = BMC_BLOCKS[id];
      lines.push(meta.name);
      const blockNotes = shownNotes[id] || [];
      if (blockNotes.length === 0) {
        lines.push('  (empty)');
      } else {
        blockNotes.forEach((n) => {
          lines.push(`  • ${n.item_text}${n.is_assumption ? '  [assumption]' : ''}`);
        });
      }
      lines.push('');
    });
    return lines.join('\n');
  }, [exportVentureName, exportVersionLabel, shownNotes]);

  // Printable A4 HTML canvas matching Web ExportCanvasModal.tsx
  const exportPrintableHtml = useMemo(() => {
    const escapeHtml = (s: string) =>
      s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

    const cell = (id: BmcBlockId) => {
      const meta = BMC_BLOCKS[id];
      const itemsHtml = (shownNotes[id] || [])
        .map((n) => `<li>${escapeHtml(n.item_text)}${n.is_assumption ? ' <em>(assumption)</em>' : ''}</li>`)
        .join('');
      return `
        <section style="grid-area:${id}">
          <h3><span>${meta.number}</span>${escapeHtml(meta.name)}</h3>
          <ul>${itemsHtml}</ul>
        </section>`;
    };

    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=960, initial-scale=0.36, maximum-scale=2.0, user-scalable=yes"><title>${escapeHtml(exportVentureName)} — Business Model Canvas</title>
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      * { box-sizing: border-box; }
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 12px; background: #fff; }
      header { display:flex; justify-content:space-between; align-items:baseline; border-bottom: 3px solid #0f0fbd; padding-bottom: 6px; margin-bottom: 8px; }
      header h1 { font-size: 18px; margin: 0; } header p { margin: 0; font-size: 11px; color: #475569; }
      .grid { display:grid; gap:6px; grid-template-columns: repeat(10, 1fr); grid-template-rows: minmax(175px, auto) minmax(175px, auto) minmax(125px, auto);
        grid-template-areas: "kp kp ka ka vp vp cr cr cs cs" "kp kp kr kr vp vp ch ch cs cs" "co co co co co rs rs rs rs rs"; }
      section { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; overflow: hidden; background: #fff; }
      h3 { font-size: 11px; margin: 0 0 4px; display:flex; gap:6px; align-items:center; }
      h3 span { background:#0f0fbd; color:#fff; border-radius: 4px; padding: 0 5px; font-size: 10px; }
      ul { margin: 0; padding-left: 14px; font-size: 10px; line-height: 1.35; }
      em { color: #b45309; font-style: italic; }
      footer { margin-top: 6px; font-size: 9px; color:#64748b; text-align:right; }
    </style></head><body>
    <header><h1>${escapeHtml(exportVentureName)} — Business Model Canvas</h1><p>${escapeHtml(exportVersionLabel)} · ${new Date().toLocaleDateString()}</p></header>
    <div class="grid">${BMC_CANVAS_ORDER.map(cell).join('')}</div>
    <footer>Generated with StrideNex VentureLab</footer>
    </body></html>`;
  }, [exportVentureName, exportVersionLabel, shownNotes]);

  const handleCopyExportText = () => {
    Clipboard.setString(exportText);
    showToast('Canvas copied to clipboard', 'success');
  };

  const handleShareCanvas = async () => {
    try {
      await Share.share({
        title: `${exportVentureName} — Business Model Canvas`,
        message: exportText,
      });
    } catch {
      showToast('Couldn’t share canvas', 'error');
    }
  };

  const handleDownloadFile = async (ext: 'txt' | 'pdf') => {
    if (exportingFile) return;
    setExportingFile(true);
    try {
      const fileName = `${exportFileBase}.${ext}`;
      const localPath = `${Dirs.CacheDir}/${fileName}`;

      if (ext === 'pdf') {
        const pdfBlocks = Object.fromEntries(
          BMC_CANVAS_ORDER.map((id) => [
            id,
            (shownNotes[id] || []).map((n) => ({
              text: n.item_text,
              isAssumption: !!n.is_assumption,
            })),
          ])
        ) as Record<BmcBlockId, { text: string; isAssumption: boolean }[]>;

        const pdfMeta = Object.fromEntries(
          BMC_CANVAS_ORDER.map((id) => [
            id,
            { id, number: BMC_BLOCKS[id].number, name: BMC_BLOCKS[id].name },
          ])
        ) as Record<BmcBlockId, { id: BmcBlockId; number: number; name: string }>;

        const base64Pdf = generateBmcPdfBase64({
          ventureName: exportVentureName,
          versionLabel: exportVersionLabel,
          blocks: pdfBlocks,
          blockMeta: pdfMeta,
        });
        await FileSystem.writeFile(localPath, base64Pdf, 'base64');
      } else {
        await FileSystem.writeFile(localPath, exportText, 'utf8');
      }

      if (Platform.OS === 'android') {
        try {
          await FileSystem.cpExternal(localPath, fileName, 'downloads');
          showToast(`Saved ${fileName} to Downloads`, 'success');
          return;
        } catch {
          // Fallback to native Share sheet if external storage copy fails
        }
      }

      if (Platform.OS === 'ios') {
        await Share.share({
          title: fileName,
          url: localPath.startsWith('file://') ? localPath : `file://${localPath}`,
        });
      } else {
        await Share.share({
          title: fileName,
          message: exportText,
        });
      }
    } catch {
      showToast(`Couldn’t download .${ext} file`, 'error');
    } finally {
      setExportingFile(false);
    }
  };

  const handleRefineInIdeaDiscovery = async () => {
    if (activeVenture?.name) {
      await AsyncStorage.setItem('activeVentureId', activeVenture.name);
      if (activeVenture.venture_name) {
        await AsyncStorage.setItem('activeVentureName', activeVenture.venture_name);
      }
    }
    const params = {
      ventureId: activeVenture?.name,
      ventureName: activeVenture?.venture_name,
    };
    const parent = navigation.getParent();
    if (parent) {
      try {
        parent.navigate('ModuleTabs', {
          screen: 'Discovery',
          params,
        });
        return;
      } catch {
        // fallback
      }
    }
    try {
      navigation.navigate('Discovery' as any, params);
    } catch {
      navigation.navigate('Idea Discovery' as any, params);
    }
  };

  if (!activeVenture && loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <VentureEmptyState mode="loading" />
      </SafeAreaView>
    );
  }

  if (!activeVenture && error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <VentureEmptyState mode="error" error={error} onRetry={initialize} />
      </SafeAreaView>
    );
  }

  if (!activeVenture) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <VentureEmptyState mode="empty" onCreate={() => setShowCreateVenture(true)} />
        <QuickCreateVentureModal
          visible={showCreateVenture}
          onClose={() => setShowCreateVenture(false)}
          onCreated={(created) => {
            setVentures((prev) => [created, ...prev.filter((v) => v.name !== created.name)]);
            setActiveVenture(created);
            const parent = navigation.getParent?.();
            if (parent) {
              parent.navigate('ModuleTabs', {
                screen: 'Discovery',
                params: { ventureId: created.name, ventureName: created.venture_name || created.name },
              });
            } else {
              navigation.navigate('Discovery', {
                ventureId: created.name,
                ventureName: created.venture_name || created.name,
              });
            }
          }}
        />
      </SafeAreaView>
    );
  }

  if (error && !canvasData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <AlertTriangle size={36} color="#DC2626" />
          <Text style={styles.errorTitle}>Couldn’t load your canvas</Text>
          <Text style={styles.errorBody}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => activeVenture && loadCanvasForVenture(activeVenture.name)}
          >
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        {/* Invitations & Read-Only Banners matching Web */}
        <PendingInvitesBanner
          count={invitationsCount}
          onPressView={() => {
            const parent = navigation.getParent?.();
            if (parent) parent.navigate('ModuleTabs', { screen: 'Team' });
            else navigation.navigate('Team');
          }}
        />
        {isReadOnly && <ReadOnlyAccessBanner />}

        {/* Top Hero Card matching Web */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.bmcTagRow}>
                <Sparkles size={13} color="#0F0FBD" />
                <Text style={styles.bmcTagText}>BUSINESS MODEL CANVAS</Text>
              </View>

              {/* Venture Selector Trigger */}
              <View ref={ventureTriggerRef} collapsable={false} style={{ alignSelf: 'flex-start' }}>
                <TouchableOpacity
                  style={styles.venturePickerBtn}
                  onPress={openVenturePicker}
                  activeOpacity={0.7}
                >
                  <Text style={styles.ventureTitle}>
                    {activeVenture?.venture_name || activeVenture?.name || 'My Venture'}
                  </Text>
                  <ChevronDown size={18} color="#475569" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </View>

              {/* Stage and Status Badges */}
              <View style={styles.badgeRow}>
                <View style={[styles.stageBadge, { backgroundColor: getStageTagStyles(activeVenture?.stage).bg }]}>
                  <Text style={[styles.stageBadgeText, { color: getStageTagStyles(activeVenture?.stage).text }]}>
                    {activeVenture?.stage || 'Discovery'}
                  </Text>
                </View>
                {activeVenture?.status === 'Archived' && (
                  <View style={styles.archivedBadge}>
                    <Text style={styles.archivedBadgeText}>Archived</Text>
                  </View>
                )}
              </View>

              {activeVenture?.tagline && (
                <Text style={styles.ventureTagline} numberOfLines={2}>
                  {activeVenture.tagline}
                </Text>
              )}
            </View>
          </View>

          {/* Action Buttons Bar matching Web (wraps cleanly so buttons aren't clipped on iOS) */}
          <View style={styles.actionButtonsRow}>
            {canEdit && (
              <TouchableOpacity
                style={[styles.outlineActionBtn, !!viewingVersion && { opacity: 0.5 }]}
                disabled={!!viewingVersion}
                onPress={() => setSnapshotOpen(true)}
                activeOpacity={0.7}
              >
                <Camera size={14} color="#0F172A" style={{ marginRight: 6 }} />
                <Text style={styles.outlineActionBtnText}>Snapshot</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.outlineActionBtn}
              onPress={() => setExportOpen(true)}
              activeOpacity={0.7}
            >
              <Download size={14} color="#0F172A" style={{ marginRight: 6 }} />
              <Text style={styles.outlineActionBtnText}>Export</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.outlineActionBtn, revealCount !== null && { opacity: 0.5 }]}
              disabled={revealCount !== null}
              onPress={handleReplayReveal}
              activeOpacity={0.7}
            >
              <Play size={14} color="#0F172A" style={{ marginRight: 6 }} />
              <Text style={styles.outlineActionBtnText}>Replay</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.refineDiscoveryBtn}
              onPress={handleRefineInIdeaDiscovery}
              activeOpacity={0.8}
            >
              <Text style={styles.refineDiscoveryBtnText}>
                {canEdit ? 'Refine in Idea Discovery' : 'View Idea Discovery'}
              </Text>
              <ArrowRight size={14} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          </View>

          {/* Versions Dropdown Trigger & KPIs Row */}
          <View style={styles.metaRow}>
            {/* Version Dropdown Button & Inline Popover Dropdown */}
            <View style={styles.versionDropdownWrapper}>
              <TouchableOpacity
                style={styles.versionBtn}
                onPress={() => setShowVersionDropdown(!showVersionDropdown)}
                activeOpacity={0.7}
              >
                {viewLoading ? (
                  <ActivityIndicator size="small" color="#0F0FBD" style={{ marginRight: 6 }} />
                ) : (
                  <History size={14} color="#475569" style={{ marginRight: 6 }} />
                )}
                <Text style={styles.versionBtnText}>
                  {viewingVersion ? vLabel(viewingVersion) : activeLabel}
                </Text>
                <View
                  style={[
                    styles.versionStatePill,
                    viewingVersion ? styles.versionStatePillViewing : styles.versionStatePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.versionStatePillText,
                      viewingVersion ? styles.versionStatePillTextViewing : styles.versionStatePillTextActive,
                    ]}
                  >
                    {viewingVersion ? 'Viewing' : 'Active'}
                  </Text>
                </View>
                <ChevronDown
                  size={14}
                  color="#64748B"
                  style={{
                    marginLeft: 4,
                    transform: [{ rotate: showVersionDropdown ? '180deg' : '0deg' }],
                  }}
                />
              </TouchableOpacity>

              {/* Version Selector Dropdown Menu - Directly underneath the version button */}
              {showVersionDropdown && (
                <View style={styles.inlineVersionDropdown}>
                  <View style={styles.pickerDropdownHeaderRow}>
                    <Text style={styles.pickerDropdownHeader}>Canvas Versions</Text>
                    <TouchableOpacity
                      onPress={() => setShowVersionDropdown(false)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <X size={14} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                  <ScrollView style={{ maxHeight: 250 }} nestedScrollEnabled>
                    {versions.length === 0 ? (
                      <Text style={styles.emptyNotice}>No saved versions yet.</Text>
                    ) : (
                      versions.map((v) => {
                        const isCurrentActive = v.is_active === 1;
                        const isBeingViewed = viewingVersion?.name === v.name;
                        const isSelected = viewingVersion ? isBeingViewed : isCurrentActive;
                        return (
                          <TouchableOpacity
                            key={v.name}
                            style={[
                              styles.pickerItem,
                              isSelected && styles.pickerItemSelected,
                            ]}
                            onPress={() => {
                              setShowVersionDropdown(false);
                              handleOpenVersion(v);
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={styles.versionItemTitle}>{vLabel(v)}</Text>
                                {isCurrentActive && (
                                  <View style={styles.activePillSmall}>
                                    <Text style={styles.activePillSmallText}>Active</Text>
                                  </View>
                                )}
                                {isBeingViewed && (
                                  <View style={styles.viewingPillSmall}>
                                    <Text style={styles.viewingPillSmallText}>Viewing</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.versionItemNote} numberOfLines={1}>
                                {v.is_active ? (
                                  <Text style={{ color: '#0F0FBD', fontWeight: '600' }}>Active · </Text>
                                ) : null}
                                {v.version_note || (isCurrentActive ? 'Current canvas' : 'Snapshot')}
                              </Text>
                              <Text style={styles.versionItemMeta}>
                                {safeDate(v.creation)} · {v.total_items_count} notes
                              </Text>
                            </View>
                            {isSelected ? (
                              <Check size={16} color="#0F0FBD" />
                            ) : (
                              <Eye size={16} color="#94A3B8" />
                            )}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* 3 Stat Tiles (KPIs) */}
            <View style={styles.kpiTilesRow}>
              <View style={[styles.kpiTile, styles.kpiTileTotal]}>
                <StickyNote size={13} color="#475569" style={{ marginRight: 5 }} />
                <View style={styles.kpiTextWrap}>
                  <Text style={styles.kpiLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    TOTAL
                  </Text>
                  <Text style={styles.kpiValue}>{counts.total}</Text>
                </View>
              </View>

              <View style={[styles.kpiTile, styles.kpiTileAssumptions]}>
                <FlaskConical size={13} color="#B45309" style={{ marginRight: 5 }} />
                <View style={styles.kpiTextWrap}>
                  <Text
                    style={[styles.kpiLabel, { color: '#B45309' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    ASSUMPTIONS
                  </Text>
                  <Text style={[styles.kpiValue, { color: '#78350F' }]}>{counts.assumptions}</Text>
                </View>
              </View>

              <View style={[styles.kpiTile, styles.kpiTileValidated]}>
                <BadgeCheck size={13} color="#047857" style={{ marginRight: 5 }} />
                <View style={styles.kpiTextWrap}>
                  <Text
                    style={[styles.kpiLabel, { color: '#047857' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    VALIDATED
                  </Text>
                  <Text style={[styles.kpiValue, { color: '#065F46' }]}>{counts.validated}</Text>
                </View>
              </View>
            </View>

            {/* Validation Progress Meter */}
            <View style={styles.validationMeterContainer}>
              <View style={styles.validationMeterHeader}>
                <Text style={styles.validationMeterCopy}>
                  {validationCopy(counts.pct, counts.total)}
                </Text>
                <Text style={styles.validationMeterPct}>{counts.pct}%</Text>
              </View>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${counts.pct}%` }]} />
              </View>
            </View>
          </View>
        </View>

        {/* Read-Only Historical Snapshot Banner */}
        {viewingVersion && (
          <View style={styles.historicalBanner}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Eye size={15} color="#0F0FBD" />
                <Text style={styles.historicalBannerTitle}>
                  Viewing snapshot <Text style={{ fontWeight: '800' }}>{vLabel(viewingVersion)}</Text> (Read-Only)
                </Text>
              </View>
              {viewingVersion.version_note && (
                <Text style={styles.historicalBannerSub} numberOfLines={1}>
                  {viewingVersion.version_note}
                </Text>
              )}
            </View>

            <View style={styles.historicalBannerActions}>
              <TouchableOpacity
                style={styles.backActiveBtn}
                onPress={() => {
                  setViewingVersion(null);
                  setViewingNotes(null);
                }}
              >
                <Text style={styles.backActiveBtnText}>Active Canvas</Text>
              </TouchableOpacity>

              {canEdit && (
                <TouchableOpacity
                  style={styles.restoreActionBtn}
                  onPress={() => setRestoreOpen(true)}
                >
                  <RotateCcw size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                  <Text style={styles.restoreActionBtnText}>Restore</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* 9 Blocks in Web Canvas Order: Key Partners, Key Activities, Key Resources, etc. */}
        <View style={styles.blocksContainer}>
          {BMC_CANVAS_ORDER.map((blockId, index) => {
            const meta = BMC_BLOCKS[blockId];
            const blockNotes = shownNotes[blockId] || [];
            const validatedCount = blockNotes.filter((n) => !n.is_assumption).length;
            const isAdding = addingBlockId === blockId;
            const IconComponent = meta.icon;
            const blockProgress = viewingVersion ? undefined : progressByBlock[blockId];
            const linkedPct = blockProgress ? Math.round(blockProgress.progress_percent) : 0;
            const blockStatus: BlockStatus | undefined = blockProgress?.block_status;
            const barColor =
              blockStatus === 'Completed'
                ? '#10B981'
                : blockStatus === 'In Progress'
                ? '#0F0FBD'
                : '#94A3B8';

            const isRevealed =
              revealCount === null ? true : index < revealCount;

            return (
              <View
                key={blockId}
                style={[
                  styles.blockCell,
                  !isRevealed && styles.blockCellHidden,
                  blockId === 'vp' && styles.blockCellVpHighlight,
                ]}
              >
                {/* Colored Top Family Strip matching Web */}
                <View style={[styles.blockAccentStrip, { backgroundColor: meta.accent.strip }]} />

                {/* Block Header */}
                <View style={styles.blockHeader}>
                  <View style={[styles.blockIconContainer, { backgroundColor: meta.accent.iconBg }]}>
                    <IconComponent size={18} color={meta.accent.iconColor} />
                  </View>

                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.blockName}>{meta.name}</Text>
                    <Text style={styles.blockCountText}>
                      {blockNotes.length === 0 ? 'Empty' : `${blockNotes.length} note${blockNotes.length === 1 ? '' : 's'}`}
                      {validatedCount > 0 && (
                        <Text style={{ color: '#047857' }}> · {validatedCount} ✓</Text>
                      )}
                    </Text>

                    {blockProgress && (
                      <View
                        style={[
                          styles.blockProgressPill,
                          blockStatus === 'Unlinked'
                            ? styles.blockProgressPillUnlinked
                            : blockStatus === 'Completed'
                            ? styles.blockProgressPillDone
                            : blockStatus === 'In Progress'
                            ? styles.blockProgressPillProgress
                            : styles.blockProgressPillPending,
                        ]}
                      >
                        {blockStatus === 'Unlinked' ? (
                          <Unlink size={10} color="#94A3B8" />
                        ) : blockStatus === 'Completed' ? (
                          <CheckCircle2 size={10} color="#065F46" />
                        ) : blockStatus === 'In Progress' ? (
                          <PlayCircle size={10} color="#0F0FBD" />
                        ) : (
                          <Circle size={10} color="#334155" />
                        )}
                        <Text
                          style={[
                            styles.blockProgressPillText,
                            blockStatus === 'Unlinked'
                              ? { color: '#94A3B8', fontWeight: '600' }
                              : blockStatus === 'Completed'
                              ? { color: '#065F46' }
                              : blockStatus === 'In Progress'
                              ? { color: '#0F0FBD' }
                              : { color: '#334155' },
                          ]}
                        >
                          {blockStatus === 'Unlinked' ? 'No milestones linked' : blockStatus}
                        </Text>
                      </View>
                    )}
                  </View>

                  {!isCanvasReadOnly && !isAdding && (
                    <TouchableOpacity
                      style={styles.addNoteIconBtn}
                      onPress={() => {
                        setAddingBlockId(blockId);
                        setDraftText('');
                        setDraftIsAssumption(true);
                      }}
                      activeOpacity={0.7}
                    >
                      <Plus size={18} color="#0F0FBD" />
                    </TouchableOpacity>
                  )}
                </View>

                {blockProgress &&
                  blockProgress.total_linked > 0 &&
                  blockProgress.block_status !== 'Unlinked' && (
                    <View style={styles.blockProgressWrap}>
                      <View style={styles.blockProgressTrack}>
                        <View
                          style={[
                            styles.blockProgressFill,
                            { width: `${linkedPct}%`, backgroundColor: barColor },
                          ]}
                        />
                      </View>
                      <TouchableOpacity
                        style={styles.blockProgressTrigger}
                        onPress={() =>
                          setProgressModal({ blockName: meta.name, progress: blockProgress })
                        }
                        activeOpacity={0.7}
                      >
                        <Text style={styles.blockProgressTriggerText}>
                          {blockProgress.completed_linked}/{blockProgress.total_linked} lever
                          {blockProgress.total_linked === 1 ? '' : 's'} completed ·{' '}
                          <Text style={{ color: '#94A3B8' }}>{linkedPct}%</Text>
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                {/* Block Description */}
                <Text style={styles.blockDescription}>{meta.description}</Text>

                {/* Notes List */}
                {blockNotes.length === 0 && !isAdding ? (
                  isCanvasReadOnly ? (
                    <View style={styles.emptyDashedBox}>
                      <Text style={styles.emptyDashedText}>
                        {viewingVersion ? 'Empty in this version' : 'Empty block'}
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.emptyDashedBox}
                      onPress={() => {
                        setAddingBlockId(blockId);
                        setDraftText('');
                        setDraftIsAssumption(true);
                      }}
                    >
                      <Text style={styles.emptyDashedTitle}>No items added yet</Text>
                      <Text style={styles.emptyDashedSub}>Tap to add your first idea</Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <View style={styles.notesList}>
                    {blockNotes.map((note) => {
                      const isAssumption = !!note.is_assumption;
                      const isEditing = editingNoteId === note.row_id;

                      if (isEditing) {
                        return (
                          <View key={note.row_id} style={styles.editingNoteBox}>
                            <TextInput
                              style={styles.editingInput}
                              value={editingText}
                              onChangeText={setEditingText}
                              autoFocus
                              maxLength={200}
                              onSubmitEditing={() => handleSaveNoteText(blockId, note)}
                            />
                            <View style={styles.editingActions}>
                              <TouchableOpacity
                                style={styles.noteIconBtn}
                                disabled={editingBusy || !editingText.trim()}
                                onPress={() => handleSaveNoteText(blockId, note)}
                              >
                                {editingBusy ? (
                                  <ActivityIndicator size="small" color="#0F0FBD" />
                                ) : (
                                  <Check size={16} color="#0F0FBD" />
                                )}
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.noteIconBtn}
                                onPress={() => setEditingNoteId(null)}
                              >
                                <X size={16} color="#64748B" />
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      }

                      return (
                        <View
                          key={note.row_id}
                          style={[
                            styles.noteCard,
                            isAssumption ? styles.noteCardAssumption : styles.noteCardValidated,
                          ]}
                        >
                          {/* Colored left strip */}
                          <View
                            style={[
                              styles.noteLeftStrip,
                              isAssumption ? styles.noteLeftStripAssumption : styles.noteLeftStripValidated,
                            ]}
                          />

                          <View style={{ flex: 1, paddingVertical: 8, paddingLeft: 12, paddingRight: 8 }}>
                            {/* Note Text */}
                            {isCanvasReadOnly ? (
                              <Text style={styles.noteText}>{note.item_text}</Text>
                            ) : (
                              <TouchableOpacity
                                onPress={() => {
                                  setEditingNoteId(note.row_id);
                                  setEditingText(note.item_text);
                                }}
                              >
                                <Text style={styles.noteText}>{note.item_text}</Text>
                              </TouchableOpacity>
                            )}

                            {/* Status Pill & Action Buttons */}
                            <View style={styles.noteFooter}>
                              {/* Status Pill matching Web */}
                              <TouchableOpacity
                                style={[
                                  styles.statusPill,
                                  isAssumption ? styles.statusPillAssumption : styles.statusPillValidated,
                                ]}
                                disabled={isCanvasReadOnly}
                                onPress={() => handleToggleAssumption(blockId, note)}
                                activeOpacity={0.7}
                              >
                                {isAssumption ? (
                                  <FlaskConical size={12} color="#B45309" style={{ marginRight: 4 }} />
                                ) : (
                                  <BadgeCheck size={12} color="#047857" style={{ marginRight: 4 }} />
                                )}
                                <Text
                                  style={[
                                    styles.statusPillText,
                                    isAssumption ? styles.statusPillTextAssumption : styles.statusPillTextValidated,
                                  ]}
                                >
                                  {isAssumption ? 'Assumption' : 'Validated'}
                                </Text>
                                {!isCanvasReadOnly && (
                                  <Text
                                    style={[
                                      styles.statusPillHint,
                                      isAssumption ? styles.statusPillHintAssumption : styles.statusPillHintValidated,
                                    ]}
                                  >
                                    {' '}· {isAssumption ? 'validate' : 'undo'}
                                  </Text>
                                )}
                              </TouchableOpacity>

                              {!isCanvasReadOnly && (
                                <View style={styles.noteIconsRow}>
                                  <TouchableOpacity
                                    style={styles.noteActionBtn}
                                    onPress={() => {
                                      setEditingNoteId(note.row_id);
                                      setEditingText(note.item_text);
                                    }}
                                  >
                                    <Pencil size={13} color="#64748B" />
                                  </TouchableOpacity>

                                  <TouchableOpacity
                                    style={styles.noteActionBtn}
                                    onPress={() => setPendingDelete({ block: blockId, note })}
                                  >
                                    <Trash2 size={13} color="#EF4444" />
                                  </TouchableOpacity>
                                </View>
                              )}
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* Inline Add Note Form matching Web */}
                {!isCanvasReadOnly && isAdding && (
                  <View style={styles.addNoteForm}>
                    <TextInput
                      style={styles.addNoteInput}
                      placeholder={meta.placeholder}
                      placeholderTextColor="#94A3B8"
                      value={draftText}
                      onChangeText={setDraftText}
                      autoFocus
                      maxLength={200}
                      onSubmitEditing={() => handleAddNote(blockId)}
                    />

                    {/* Segmented radio toggle: Assumption vs Validated */}
                    <View style={styles.segmentedToggle}>
                      <TouchableOpacity
                        style={[
                          styles.segmentBtn,
                          draftIsAssumption && styles.segmentBtnAssumptionActive,
                        ]}
                        onPress={() => setDraftIsAssumption(true)}
                      >
                        <FlaskConical
                          size={12}
                          color={draftIsAssumption ? '#B45309' : '#64748B'}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.segmentBtnText,
                            draftIsAssumption && styles.segmentBtnTextAssumptionActive,
                          ]}
                        >
                          Assumption
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.segmentBtn,
                          !draftIsAssumption && styles.segmentBtnValidatedActive,
                        ]}
                        onPress={() => setDraftIsAssumption(false)}
                      >
                        <BadgeCheck
                          size={12}
                          color={!draftIsAssumption ? '#047857' : '#64748B'}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.segmentBtnText,
                            !draftIsAssumption && styles.segmentBtnTextValidatedActive,
                          ]}
                        >
                          Validated
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Actions: Done & Add */}
                    <View style={styles.addFormActions}>
                      <TouchableOpacity
                        style={styles.ghostBtn}
                        onPress={() => setAddingBlockId(null)}
                      >
                        <Text style={styles.ghostBtnText}>Done</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.addSubmitBtn, addingBusy && { opacity: 0.7 }]}
                        disabled={addingBusy || !draftText.trim()}
                        onPress={() => handleAddNote(blockId)}
                      >
                        {addingBusy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Plus size={14} color="#FFFFFF" style={{ marginRight: 4 }} />
                            <Text style={styles.addSubmitBtnText}>Add</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Save Snapshot Modal matching Web */}
      <Modal
        visible={snapshotOpen}
        animationType="fade"
        transparent
        onRequestClose={() => !busy && setSnapshotOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => !busy && setSnapshotOpen(false)}
          >
            <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Save a snapshot</Text>
              <TouchableOpacity onPress={() => !busy && setSnapshotOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDescription}>
              Freeze the canvas as it is now so you can compare or come back to it later.
            </Text>

            <Text style={styles.inputLabel}>Note (optional)</Text>
            <TextInput
              style={styles.dialogInput}
              placeholder="e.g. After customer discovery interviews"
              placeholderTextColor="#94A3B8"
              value={snapshotNote}
              onChangeText={setSnapshotNote}
              maxLength={140}
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSnapshotOpen(false)}
                disabled={busy}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, busy && { opacity: 0.7 }]}
                disabled={busy}
                onPress={handleSaveSnapshot}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Camera size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.confirmBtnText}>Save snapshot</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      {/* Restore Snapshot Modal matching Web */}
      <Modal
        visible={restoreOpen}
        animationType="fade"
        transparent
        onRequestClose={() => !busy && setRestoreOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => !busy && setRestoreOpen(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {viewingVersion ? `Restore ${vLabel(viewingVersion)}?` : 'Restore version?'}
              </Text>
              <TouchableOpacity onPress={() => !busy && setRestoreOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDescription}>
              This snapshot becomes your active canvas. Save a snapshot first if you want to keep the current one.
            </Text>
            <Text style={[styles.modalDescription, { marginTop: 4, color: '#334155' }]}>
              You’ll be able to edit it again straight away.
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setRestoreOpen(false)}
                disabled={busy}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.restoreBtnBig, busy && { opacity: 0.7 }]}
                disabled={busy}
                onPress={handleRestoreVersion}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <RotateCcw size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.confirmBtnText}>Restore</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Delete Note Confirmation Modal matching Web */}
      <Modal
        visible={!!pendingDelete}
        animationType="fade"
        transparent
        onRequestClose={() => !deleting && setPendingDelete(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => !deleting && setPendingDelete(null)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete this note?</Text>
              <TouchableOpacity onPress={() => !deleting && setPendingDelete(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {pendingDelete && (
              <>
                <Text style={styles.modalDescription}>
                  It will be removed from {BMC_BLOCKS[pendingDelete.block].name}.
                </Text>

                <View
                  style={[
                    styles.deletePreviewBox,
                    pendingDelete.note.is_assumption
                      ? styles.deletePreviewBoxAssumption
                      : styles.deletePreviewBoxValidated,
                  ]}
                >
                  <Text style={styles.deletePreviewText}>“{pendingDelete.note.item_text}”</Text>
                </View>

                <Text style={[styles.modalDescription, { marginTop: 10, marginBottom: 0, fontSize: 12 }]}>
                  You can undo this for a few seconds after deleting.
                </Text>
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPendingDelete(null)}
                disabled={deleting}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.deleteConfirmBtn, deleting && { opacity: 0.7 }]}
                disabled={deleting}
                onPress={handleConfirmDelete}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Trash2 size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.deleteConfirmBtnText}>Delete</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Export Canvas Modal matching Web */}
      <Modal
        visible={exportOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setExportOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setExportOpen(false)}
          />
          <View style={styles.exportCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.modalTitle}>Export canvas</Text>
                <Text style={styles.exportSubtitle} numberOfLines={1}>
                  {exportVentureName} · {exportVersionLabel}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setExportOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Format Selector Cards matching Web */}
            <View style={styles.exportFormatRow}>
              <TouchableOpacity
                style={[
                  styles.exportFormatCard,
                  exportFormat === 'text' && styles.exportFormatCardActive,
                ]}
                onPress={() => setExportFormat('text')}
                activeOpacity={0.75}
              >
                <FileText
                  size={18}
                  color={exportFormat === 'text' ? '#0F0FBD' : '#64748B'}
                  style={{ marginTop: 1 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.exportFormatTitle}>Plain text</Text>
                  <Text style={styles.exportFormatHint} numberOfLines={2}>
                    Paste into docs, email or WhatsApp.
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.exportFormatCard,
                  exportFormat === 'pdf' && styles.exportFormatCardActive,
                ]}
                onPress={() => setExportFormat('pdf')}
                activeOpacity={0.75}
              >
                <Printer
                  size={18}
                  color={exportFormat === 'pdf' ? '#0F0FBD' : '#64748B'}
                  style={{ marginTop: 1 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.exportFormatTitle}>PDF</Text>
                  <Text style={styles.exportFormatHint} numberOfLines={2}>
                    Download A4 landscape PDF canvas.
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Body Preview */}
            {exportFormat === 'text' ? (
              <View style={styles.exportPreviewBox}>
                <ScrollView
                  style={styles.exportPreviewScroll}
                  contentContainerStyle={styles.exportPreviewScrollContent}
                  showsVerticalScrollIndicator
                  nestedScrollEnabled
                >
                  <Text selectable style={styles.exportPreviewText}>
                    {exportText}
                  </Text>
                </ScrollView>
              </View>
            ) : (
              <View>
                <View style={styles.exportWebViewBox}>
                  <WebView
                    originWhitelist={['*']}
                    source={{ html: exportPrintableHtml }}
                    style={{ flex: 1, backgroundColor: '#FFFFFF' }}
                    scalesPageToFit
                    nestedScrollEnabled
                  />
                </View>
                <View style={styles.exportPdfInfoBox}>
                  <Text style={styles.exportPdfInfoText}>
                    Tap <Text style={{ fontWeight: '700', color: '#0F172A' }}>Download PDF</Text> to save a ready-to-share A4 landscape PDF to your device. Assumptions are marked so reviewers know what still needs testing.
                  </Text>
                </View>
              </View>
            )}

            {/* Footer Actions cleanly contained inside card */}
            {exportFormat === 'text' ? (
              <View style={styles.exportFooterRow}>
                <TouchableOpacity
                  style={styles.exportShareIconBtn}
                  onPress={handleShareCanvas}
                  activeOpacity={0.75}
                >
                  <Share2 size={16} color="#0F172A" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.exportOutlineBtn}
                  onPress={handleCopyExportText}
                  activeOpacity={0.75}
                >
                  <Copy size={14} color="#0F172A" style={{ marginRight: 6 }} />
                  <Text style={styles.exportOutlineBtnText}>Copy text</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.exportPrimaryBtn, exportingFile && { opacity: 0.7 }]}
                  onPress={() => handleDownloadFile('txt')}
                  disabled={exportingFile}
                  activeOpacity={0.8}
                >
                  {exportingFile ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Download size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.exportPrimaryBtnText}>Download .txt</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.exportFooterRow}>
                <TouchableOpacity
                  style={styles.exportOutlineBtn}
                  onPress={handleShareCanvas}
                  activeOpacity={0.75}
                >
                  <Share2 size={14} color="#0F172A" style={{ marginRight: 6 }} />
                  <Text style={styles.exportOutlineBtnText}>Share text</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.exportPrimaryBtn, { flex: 1.35 }, exportingFile && { opacity: 0.7 }]}
                  onPress={() => handleDownloadFile('pdf')}
                  disabled={exportingFile}
                  activeOpacity={0.8}
                >
                  {exportingFile ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Download size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.exportPrimaryBtnText}>Download PDF</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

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
        activeVentureId={activeVenture?.name || ''}
        onClose={() => setShowVenturePicker(false)}
        onSelect={(item) => {
          if (item.raw) {
            handleSelectVenture(item.raw as ApiVenture);
          }
        }}
        onCreateNew={() => setShowCreateVenture(true)}
      />

      {/* Linked Milestones Popup matching Web CanvasBlockCell */}
      <Modal
        visible={progressModal !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setProgressModal(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setProgressModal(null)}
          />
          {progressModal && (
            <View style={[styles.exportCard, { maxWidth: 420 }]}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.modalTitle}>
                    {progressModal.blockName}: linked milestones
                  </Text>
                  <Text style={[styles.exportSubtitle, { marginTop: 3 }]}>
                    This block is completed only when every milestone linked to it is completed.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setProgressModal(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={20} color="#64748B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                {progressModal.progress.milestones.map((m, idx) => {
                  const tone =
                    m.status === 'Completed'
                      ? { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' }
                      : m.status === 'In Progress'
                      ? { bg: '#EFF6FF', border: '#BFDBFE', text: '#0F0FBD' }
                      : m.status === 'Blocked'
                      ? { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' }
                      : { bg: '#F1F5F9', border: '#E2E8F0', text: '#334155' };
                  return (
                    <View
                      key={m.name || `${m.title}-${idx}`}
                      style={[
                        styles.linkedMsRow,
                        idx === progressModal.progress.milestones.length - 1 && {
                          borderBottomWidth: 0,
                        },
                      ]}
                    >
                      <View style={styles.linkedMsSeqBadge}>
                        <Text style={styles.linkedMsSeqText}>{m.sequence || '•'}</Text>
                      </View>
                      <Text style={styles.linkedMsTitle} numberOfLines={2}>
                        {m.title}
                      </Text>
                      <View
                        style={[
                          styles.linkedMsStatusPill,
                          { backgroundColor: tone.bg, borderColor: tone.border },
                        ]}
                      >
                        <Text style={[styles.linkedMsStatusText, { color: tone.text }]}>
                          {m.status}
                        </Text>
                      </View>
                      <Text style={styles.linkedMsPctText}>
                        {Math.round(m.completion_percent)}%
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>

              <View style={{ marginTop: 14 }}>
                <TouchableOpacity
                  style={styles.openExecutionHubBtn}
                  onPress={() => {
                    const ventureId = activeVenture?.name;
                    setProgressModal(null);
                    const parent = navigation.getParent?.();
                    if (parent) {
                      parent.navigate('ModuleTabs', {
                        screen: 'Execution',
                        params: ventureId ? { ventureId } : undefined,
                      });
                    } else {
                      navigation.navigate('Execution', ventureId ? { ventureId } : undefined);
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.openExecutionHubBtnText}>Open in Execution Hub</Text>
                  <ArrowRight size={15} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>

      <QuickCreateVentureModal
        visible={showCreateVenture}
        onClose={() => setShowCreateVenture(false)}
        onCreated={(created) => {
          setVentures((prev) => [created, ...prev.filter((v) => v.name !== created.name)]);
          setActiveVenture(created);
          const parent = navigation.getParent?.();
          if (parent) {
            parent.navigate('ModuleTabs', {
              screen: 'Discovery',
              params: { ventureId: created.name, ventureName: created.venture_name || created.name },
            });
          } else {
            navigation.navigate('Discovery', {
              ventureId: created.name,
              ventureName: created.venture_name || created.name,
            });
          }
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
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 12,
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 12,
  },
  errorBody: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 14,
  },
  heroTopRow: {
    padding: 16,
  },
  bmcTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  bmcTagText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#0F0FBD',
  },
  venturePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  ventureTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  stageBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  archivedBadge: {
    backgroundColor: '#1E293B',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  archivedBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  ventureTagline: {
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
    lineHeight: 18,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  outlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  outlineActionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  refineDiscoveryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  refineDiscoveryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  metaRow: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    padding: 14,
    gap: 12,
  },
  versionDropdownWrapper: {
    width: '100%',
    zIndex: 20,
  },
  inlineVersionDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    marginTop: 6,
    paddingVertical: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  inlineVentureDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    marginTop: 8,
    paddingVertical: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  pickerDropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  versionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  versionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 6,
  },
  versionStatePill: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 99,
  },
  versionStatePillActive: {
    backgroundColor: '#D1FAE5',
  },
  versionStatePillViewing: {
    backgroundColor: '#DBEAFE',
  },
  versionStatePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  versionStatePillTextActive: {
    color: '#065F46',
  },
  versionStatePillTextViewing: {
    color: '#1E40AF',
  },
  kpiTilesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  kpiTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  kpiTileTotal: {
    flex: 0.85,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  kpiTileAssumptions: {
    flex: 1.2,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  kpiTileValidated: {
    flex: 1.05,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.2,
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
  },
  validationMeterContainer: {
    marginTop: 2,
  },
  validationMeterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  validationMeterCopy: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  validationMeterPct: {
    fontSize: 12,
    fontWeight: '800',
    color: '#047857',
  },
  progressBarBg: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 99,
  },
  pickerDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginHorizontal: 14,
    marginBottom: 12,
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  pickerDropdownHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  pickerItemSelected: {
    backgroundColor: '#EEF2FF',
  },
  pickerItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  pickerItemTextSelected: {
    color: '#0F0FBD',
  },
  pickerItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  versionItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  versionItemNote: {
    fontSize: 11.5,
    color: '#475569',
    marginTop: 2,
  },
  versionItemMeta: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  activePillSmall: {
    backgroundColor: '#DCFCE7',
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 99,
  },
  activePillSmallText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#166534',
  },
  viewingPillSmall: {
    backgroundColor: '#DBEAFE',
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 99,
  },
  viewingPillSmallText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#1E40AF',
  },
  emptyNotice: {
    fontSize: 12,
    color: '#94A3B8',
    padding: 14,
  },
  historicalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  historicalBannerTitle: {
    fontSize: 12.5,
    color: '#1E40AF',
  },
  historicalBannerSub: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 2,
  },
  historicalBannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backActiveBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 8,
  },
  backActiveBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1E40AF',
  },
  restoreActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  restoreActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  blocksContainer: {
    gap: 12,
  },
  blockCell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  blockCellHidden: {
    opacity: 0.15,
  },
  blockCellVpHighlight: {
    borderColor: '#C7D2FE',
  },
  blockAccentStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  blockIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  blockCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  addNoteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockDescription: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 8,
  },
  emptyDashedBox: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyDashedTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  emptyDashedSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  emptyDashedText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  notesList: {
    gap: 8,
    marginTop: 4,
  },
  noteCard: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteCardAssumption: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  noteCardValidated: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  noteLeftStrip: {
    width: 4,
  },
  noteLeftStripAssumption: {
    backgroundColor: '#F59E0B',
  },
  noteLeftStripValidated: {
    backgroundColor: '#10B981',
  },
  noteText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1E293B',
    lineHeight: 18,
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusPillAssumption: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  statusPillValidated: {
    backgroundColor: '#D1FAE5',
    borderColor: '#A7F3D0',
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusPillTextAssumption: {
    color: '#92400E',
  },
  statusPillTextValidated: {
    color: '#065F46',
  },
  statusPillHint: {
    fontSize: 10,
    fontWeight: '600',
    opacity: 0.8,
  },
  statusPillHintAssumption: {
    color: '#B45309',
  },
  statusPillHintValidated: {
    color: '#047857',
  },
  noteIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteActionBtn: {
    padding: 5,
    borderRadius: 6,
  },
  editingNoteBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#0F0FBD',
    borderRadius: 10,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editingInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    padding: 4,
  },
  editingActions: {
    flexDirection: 'row',
    gap: 4,
  },
  noteIconBtn: {
    padding: 6,
  },
  addNoteForm: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
  },
  addNoteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  segmentedToggle: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    padding: 2,
    marginTop: 8,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 6,
  },
  segmentBtnAssumptionActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentBtnValidatedActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentBtnTextAssumptionActive: {
    color: '#92400E',
    fontWeight: '700',
  },
  segmentBtnTextValidatedActive: {
    color: '#065F46',
    fontWeight: '700',
  },
  addFormActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  ghostBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  ghostBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  addSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  addSubmitBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalDescription: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 14,
    marginBottom: 4,
  },
  dialogInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  restoreBtnBig: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  deletePreviewBox: {
    borderRadius: 8,
    padding: 10,
    marginVertical: 12,
    borderWidth: 1,
  },
  deletePreviewBoxAssumption: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  deletePreviewBoxValidated: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  deletePreviewText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#334155',
  },
  deleteConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  deleteConfirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  exportCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    maxHeight: '88%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  exportSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  exportFormatRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    marginBottom: 12,
  },
  exportFormatCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  exportFormatCardActive: {
    borderColor: '#0F0FBD',
    backgroundColor: '#EFF6FF',
  },
  exportFormatTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  exportFormatHint: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 14,
  },
  exportPreviewBox: {
    height: 250,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  exportPreviewScroll: {
    flex: 1,
  },
  exportPreviewScrollContent: {
    padding: 12,
  },
  exportPreviewText: {
    fontSize: 11.5,
    lineHeight: 17,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#1E293B',
  },
  exportWebViewBox: {
    height: 185,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  exportPdfInfoBox: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
  },
  exportPdfInfoText: {
    fontSize: 11.5,
    lineHeight: 17,
    color: '#475569',
  },
  exportFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  exportShareIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportOutlineBtn: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
  },
  exportOutlineBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  exportPrimaryBtn: {
    flex: 1.15,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    paddingHorizontal: 12,
  },
  exportPrimaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  blockProgressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 5,
  },
  blockProgressPillUnlinked: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  blockProgressPillDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  blockProgressPillProgress: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  blockProgressPillPending: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  blockProgressPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  blockProgressWrap: {
    marginTop: 8,
    marginBottom: 4,
  },
  blockProgressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  blockProgressFill: {
    height: '100%',
    borderRadius: 99,
  },
  blockProgressTrigger: {
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  blockProgressTriggerText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    textDecorationLine: 'underline',
  },
  linkedMsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  linkedMsSeqBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkedMsSeqText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },
  linkedMsTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  linkedMsStatusPill: {
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  linkedMsStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  linkedMsPctText: {
    width: 36,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  openExecutionHubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F0FBD',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  openExecutionHubBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
