import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChevronRight,
  Folder,
  Grid3x3,
  ListChecks,
  Search,
  X,
} from 'lucide-react-native';
import { getVentures, type ApiVenture } from '@/api/venture.services';
import { canvasService, type ActiveCanvasData } from '@/api/canvas.services';
import { executionService, type VentureTask } from '@/api/execution.services';

const VENTURE_NAV_ITEMS = [
  { key: 'overview', label: 'Overview', tab: 'Overview' },
  { key: 'ventures', label: 'My Ventures', tab: 'My Ventures' },
  { key: 'discovery', label: 'Idea Discovery', tab: 'Discovery' },
  { key: 'canvas', label: 'Business Model Canvas', tab: 'Canvas' },
  { key: 'execution', label: 'Execution Hub', tab: 'Execution' },
  { key: 'team', label: 'Team & Collaboration', tab: 'Team' },
] as const;

type ResultKind = 'page' | 'venture' | 'canvas' | 'task';

interface SearchResult {
  key: string;
  label: string;
  sub: string;
  tab: string;
  kind: ResultKind;
  ventureId?: string;
  ventureName?: string;
}

const KIND_ICON = {
  page: ChevronRight,
  venture: Folder,
  canvas: Grid3x3,
  task: ListChecks,
} as const;

interface VentureGlobalSearchProps {
  onClose: () => void;
  onNavigateTab: (tab: string, params?: { ventureId?: string; ventureName?: string }) => void;
}

/**
 * Global Search matching Web VentureHeader.tsx:
 * Searches VentureLab modules, non-archived ventures, active venture's canvas items, and tasks.
 */
export function VentureGlobalSearch({ onClose, onNavigateTab }: VentureGlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [ventures, setVentures] = useState<ApiVenture[]>([]);
  const [activeVentureId, setActiveVentureId] = useState<string | null>(null);
  const [canvasData, setCanvasData] = useState<ActiveCanvasData | null>(null);
  const [tasks, setTasks] = useState<VentureTask[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadIndex = async () => {
      try {
        setLoadingIndex(true);
        const [ventureList, storedId] = await Promise.all([
          getVentures().catch(() => [] as ApiVenture[]),
          AsyncStorage.getItem('activeVentureId').catch(() => null),
        ]);
        if (!mounted) return;
        setVentures(ventureList);

        const active =
          ventureList.find((v) => v.name === storedId) ||
          ventureList.find((v) => v.status !== 'Archived') ||
          ventureList[0] ||
          null;

        const targetId = active?.name ?? storedId;
        setActiveVentureId(targetId);

        if (targetId) {
          const [canvasRes, tasksRes] = await Promise.allSettled([
            canvasService.getActiveCanvas(targetId),
            executionService.getTasks({ venture: targetId }),
          ]);
          if (!mounted) return;
          if (canvasRes.status === 'fulfilled') {
            setCanvasData(canvasRes.value);
          }
          if (tasksRes.status === 'fulfilled') {
            setTasks(tasksRes.value.tasks || []);
          }
        }
      } finally {
        if (mounted) setLoadingIndex(false);
      }
    };
    loadIndex();
    return () => {
      mounted = false;
    };
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) return [];
    const out: SearchResult[] = [];

    // 1. Modules
    VENTURE_NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(term)).forEach((n) =>
      out.push({
        key: `p-${n.key}`,
        label: n.label,
        sub: 'Go to module',
        tab: n.tab,
        kind: 'page',
      })
    );

    // 2. Non-archived Ventures
    ventures
      .filter((v) => {
        if (v.status === 'Archived') return false;
        const name = (v.venture_name || v.name || '').toLowerCase();
        const sector = (v.industry_sector || '').toLowerCase();
        return name.includes(term) || sector.includes(term);
      })
      .forEach((v) =>
        out.push({
          key: `v-${v.name}`,
          label: v.venture_name || v.name,
          sub: [v.industry_sector, v.stage].filter(Boolean).join(' · ') || 'Venture',
          tab: 'Overview',
          kind: 'venture',
          ventureId: v.name,
          ventureName: v.venture_name || v.name,
        })
      );

    // 3. Active Venture's Canvas Notes
    if (canvasData?.blocks) {
      Object.entries(canvasData.blocks).forEach(([blockName, blockNotes]) => {
        (blockNotes || []).forEach((note, idx) => {
          const txt = note.item_text || '';
          if (txt.toLowerCase().includes(term)) {
            out.push({
              key: `c-${note.row_id || `${blockName}-${idx}`}`,
              label: txt,
              sub: `Canvas · ${note.block_name || blockName}`,
              tab: 'Canvas',
              kind: 'canvas',
              ventureId: activeVentureId || undefined,
            });
          }
        });
      });
    }

    // 4. Active Venture's Execution Tasks
    tasks
      .filter((t) => (t.title || '').toLowerCase().includes(term))
      .forEach((t) =>
        out.push({
          key: `t-${t.name}`,
          label: t.title,
          sub: `Task · ${t.status}`,
          tab: 'Execution',
          kind: 'task',
          ventureId: activeVentureId || undefined,
        })
      );

    return out.slice(0, 8);
  }, [query, ventures, canvasData, tasks, activeVentureId]);

  const handleSelect = async (item: SearchResult) => {
    if (item.ventureId) {
      await AsyncStorage.setItem('activeVentureId', item.ventureId).catch(() => {});
      if (item.ventureName) {
        await AsyncStorage.setItem('activeVentureName', item.ventureName).catch(() => {});
      }
    }
    setQuery('');
    onClose();
    onNavigateTab(
      item.tab,
      item.ventureId ? { ventureId: item.ventureId, ventureName: item.ventureName } : undefined
    );
  };

  const trimmed = query.trim();

  return (
    <View style={styles.wrapper}>
      <View style={styles.inputBox}>
        <Search size={16} color="#94A3B8" />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search ventures, canvas, tasks…"
          placeholderTextColor="#94A3B8"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => {
            if (results[0]) {
              handleSelect(results[0]);
            }
          }}
        />
        {loadingIndex ? (
          <ActivityIndicator size="small" color="#94A3B8" />
        ) : query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <X size={16} color="#64748B" />
          </TouchableOpacity>
        ) : null}
      </View>

      {trimmed.length > 0 && trimmed.length < 2 && (
        <Text style={styles.hintText}>Type at least 2 characters to search…</Text>
      )}

      {trimmed.length >= 2 && (
        <View style={styles.resultsCard}>
          {results.length === 0 ? (
            <Text style={styles.emptyText}>
              {loadingIndex ? 'Searching…' : `No matches for “${trimmed}”`}
            </Text>
          ) : (
            <ScrollView
              style={styles.resultsScroll}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {results.map((item, idx) => {
                const Icon = KIND_ICON[item.kind];
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.resultRow, idx > 0 && styles.resultDivider]}
                    onPress={() => handleSelect(item)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.resultIconBox}>
                      <Icon size={16} color="#475569" />
                    </View>
                    <View style={styles.resultTextWrap}>
                      <Text style={styles.resultLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={styles.resultSub} numberOfLines={1}>
                        {item.sub}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 4,
  },
  hintText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 6,
    paddingHorizontal: 2,
  },
  resultsCard: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  resultsScroll: {
    maxHeight: 280,
  },
  emptyText: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    textAlign: 'center',
    fontSize: 13,
    color: '#64748B',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resultDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  resultIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  resultLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  resultSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
});
