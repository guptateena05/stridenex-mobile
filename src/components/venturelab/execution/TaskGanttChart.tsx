import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, Marker, Path } from 'react-native-svg';
import { ChevronDown, ChevronRight, Crosshair, ArrowRight, X } from 'lucide-react-native';
import type { TaskStatus, VentureMilestone, VentureTask } from '@/api/execution.services';
import type { TaskGate } from './executionHelpers';

/* ------------------------------------------------------------------ dates */

/** Dates are whole UTC day numbers so DST never shifts a bar. */
const DAY_MS = 86_400_000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayOf(iso?: string | null): number | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS) : null;
}

const utc = (n: number) => new Date(n * DAY_MS);

const fmt = (n: number) => {
  const d = utc(n);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

const todayNum = () => {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
};

export interface GanttSpan {
  start: number;
  /** Inclusive last day. */
  end: number;
  /** True when start or end was inferred (shown lighter). */
  estimated: boolean;
}

/**
 * Where a task sits on the timeline matching Web `TaskGanttChart.tsx`:
 * Start: start_date → due_date − 5 days (not before the venture / task was created) → creation.
 * End: end_date → due_date → start. Always end ≥ start (a 1-day bar at minimum).
 */
export function taskSpan(
  t: VentureTask,
  ventureCreatedAt?: string | null,
  today = todayNum()
): GanttSpan {
  const created = dayOf(t.creation) ?? dayOf(ventureCreatedAt) ?? today;
  const floor = dayOf(ventureCreatedAt) ?? dayOf(t.creation);
  const due = dayOf(t.due_date);
  const explicitStart = dayOf(t.start_date);
  const explicitEnd = dayOf(t.end_date);
  let start =
    explicitStart ?? (due !== null ? Math.min(due, Math.max(due - 5, floor ?? -Infinity)) : created);
  let end = explicitEnd ?? due ?? start;
  if (end < start) {
    if (explicitEnd !== null && explicitStart === null) start = end;
    else end = start;
  }
  return { start, end, estimated: explicitStart === null || explicitEnd === null };
}

/* ----------------------------------------------------------------- styles */

const TONE: Record<TaskStatus, { bar: string; light: string; dot: string }> = {
  Done: { bar: '#10B981', light: '#A7F3D0', dot: '#10B981' },
  'In Progress': { bar: '#6366F1', light: '#C7D2FE', dot: '#6366F1' },
  'In Review': { bar: '#FBBF24', light: '#FDE68A', dot: '#FBBF24' },
  'To Do': { bar: '#94A3B8', light: '#E2E8F0', dot: '#CBD5E1' },
  Backlog: { bar: '#94A3B8', light: '#E2E8F0', dot: '#CBD5E1' },
};

type Zoom = 'week' | 'month';
const PX_PER_DAY: Record<Zoom, number> = { week: 16, month: 5 };
const HEAD_H = 36;
const ROW_H = 42;
const BAR_H = 20;

type Row =
  | {
      kind: 'ms';
      key: string;
      m: VentureMilestone | null;
      tasks: VentureTask[];
      y: number;
      collapsed: boolean;
    }
  | {
      kind: 'task';
      key: string;
      t: VentureTask;
      span: GanttSpan;
      y: number;
    };

export const TaskGanttChart = ({
  tasks,
  milestones,
  ventureCreatedAt,
  onOpen,
  gateOf,
  assigneeLabels,
}: {
  /** Already narrowed by milestone + assignee. */
  tasks: VentureTask[];
  milestones: VentureMilestone[];
  ventureCreatedAt?: string | null;
  onOpen: (t: VentureTask) => void;
  gateOf?: (t: VentureTask) => TaskGate;
  assigneeLabels?: Record<string, string>;
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const leftWidth = screenWidth >= 640 ? 220 : 142;

  const [zoom, setZoom] = useState<Zoom>('week');
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [viewportW, setViewportW] = useState(0);

  const scrollerRef = useRef<ScrollView>(null);
  const lastCenteredKeyRef = useRef<string>('');

  const today = todayNum();
  const ppd = PX_PER_DAY[zoom];

  const spans = useMemo(
    () => new Map(tasks.map((t) => [t.name, taskSpan(t, ventureCreatedAt, today)])),
    [tasks, ventureCreatedAt, today]
  );

  const groups = useMemo(() => {
    const known = new Set(milestones.map((m) => m.name));
    const byStart = (a: VentureTask, b: VentureTask) =>
      spans.get(a.name)!.start - spans.get(b.name)!.start ||
      a.order_in_column - b.order_in_column;

    const out: { key: string; m: VentureMilestone | null; tasks: VentureTask[] }[] = [...milestones]
      .sort((a, b) => a.sequence - b.sequence)
      .map((m) => ({
        key: m.name,
        m,
        tasks: tasks.filter((t) => t.milestone === m.name).sort(byStart),
      }))
      .filter((g) => g.tasks.length);

    const loose = tasks.filter((t) => !t.milestone || !known.has(t.milestone)).sort(byStart);
    if (loose.length) out.push({ key: '__none', m: null, tasks: loose });
    return out;
  }, [milestones, tasks, spans]);

  const { rows, bodyH } = useMemo(() => {
    const list: Row[] = [];
    let y = 0;
    for (const g of groups) {
      const isCollapsed = collapsed.has(g.key);
      list.push({ kind: 'ms', key: g.key, m: g.m, tasks: g.tasks, y, collapsed: isCollapsed });
      y += ROW_H;
      if (!isCollapsed) {
        for (const t of g.tasks) {
          list.push({ kind: 'task', key: t.name, t, span: spans.get(t.name)!, y });
          y += ROW_H;
        }
      }
    }
    return { rows: list, bodyH: y };
  }, [groups, collapsed, spans]);

  const { first, width, ticks, todayX } = useMemo(() => {
    const points = [today, ...Array.from(spans.values()).flatMap((s) => [s.start, s.end])];
    const minDay = Math.min(...points) - 7;
    const maxDay = Math.max(...points) + 14;
    const totalW = Math.max((maxDay - minDay + 1) * ppd, 220);

    const tickList: { x: number; label: string }[] = [];
    for (let n = minDay; n <= maxDay; n++) {
      const d = utc(n);
      if (zoom === 'week' && d.getUTCDay() === 1) {
        tickList.push({ x: (n - minDay) * ppd, label: `${d.getUTCDate()} ${MON[d.getUTCMonth()]}` });
      }
      if (zoom === 'month' && d.getUTCDate() === 1) {
        tickList.push({
          x: (n - minDay) * ppd,
          label: `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
        });
      }
    }

    return {
      first: minDay,
      width: totalW,
      ticks: tickList,
      todayX: (today - minDay) * ppd + ppd / 2,
    };
  }, [today, spans, ppd, zoom]);

  const xOf = useCallback((n: number) => (n - first) * ppd, [first, ppd]);

  const centreToday = useCallback(
    (animated = true) => {
      if (!scrollerRef.current || viewportW <= 0) return;
      const targetX = Math.max(0, todayX - viewportW / 2);
      scrollerRef.current.scrollTo({ x: targetX, animated });
    },
    [todayX, viewportW]
  );

  // Center on Today only when initially laid out or when zoom changes (not on every data update)
  useEffect(() => {
    if (viewportW <= 0) return;
    const scaleKey = `${zoom}`;
    if (lastCenteredKeyRef.current === scaleKey) return;
    const isInitial = lastCenteredKeyRef.current === '';
    lastCenteredKeyRef.current = scaleKey;
    const id = setTimeout(() => centreToday(!isInitial), 20);
    return () => clearTimeout(id);
  }, [zoom, viewportW, centreToday]);

  const inspectedTask = useMemo(
    () => (selectedTaskId ? tasks.find((t) => t.name === selectedTaskId) ?? null : null),
    [selectedTaskId, tasks]
  );

  const arrows = useMemo(() => {
    if (!inspectedTask) return [];
    const taskRows = new Map<string, Extract<Row, { kind: 'task' }>>();
    for (const r of rows) {
      if (r.kind === 'task') taskRows.set(r.key, r);
    }
    const links = [
      ...inspectedTask.dependencies.map((d) => [d.depends_on_task, inspectedTask.name] as const),
      ...tasks
        .filter((t) => t.dependencies.some((d) => d.depends_on_task === inspectedTask.name))
        .map((t) => [inspectedTask.name, t.name] as const),
    ];
    const out: { key: string; d: string; done: boolean }[] = [];
    for (const [from, to] of links) {
      const a = taskRows.get(from);
      const b = taskRows.get(to);
      if (!a || !b) continue;
      const sx = xOf(a.span.end + 1);
      const sy = a.y + ROW_H / 2;
      const ex = xOf(b.span.start);
      const ey = b.y + ROW_H / 2;
      const d =
        ex - 10 >= sx + 10
          ? `M${sx},${sy} H${ex - 10} V${ey} H${ex}`
          : `M${sx},${sy} H${sx + 10} V${(sy + ey) / 2} H${ex - 10} V${ey} H${ex}`;
      out.push({ key: `${from}->${to}`, d, done: a.t.status === 'Done' });
    }
    return out;
  }, [inspectedTask, rows, tasks, xOf]);

  const toggleGroup = (k: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  if (!groups.length) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>No tasks to show yet.</Text>
      </View>
    );
  }

  const inspectedSpan = inspectedTask ? spans.get(inspectedTask.name) : undefined;
  const inspectedGate = inspectedTask ? gateOf?.(inspectedTask) : undefined;
  const inspectedBlockers = inspectedGate?.blockers ?? [];
  const inspectedAssignee = inspectedTask?.assigned_to
    ? assigneeLabels?.[inspectedTask.assigned_to] ||
      inspectedTask.assigned_to_name ||
      inspectedTask.assigned_to
    : 'Unassigned';

  return (
    <View style={styles.card}>
      {/* Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.zoomGroup}>
          {(['week', 'month'] as const).map((z) => {
            const active = zoom === z;
            return (
              <TouchableOpacity
                key={z}
                style={[styles.zoomBtn, active && styles.zoomBtnActive]}
                onPress={() => setZoom(z)}
                activeOpacity={0.75}
              >
                <Text style={[styles.zoomText, active && styles.zoomTextActive]}>
                  {z === 'week' ? 'Week' : 'Month'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.todayBtn}
          onPress={() => centreToday(true)}
          activeOpacity={0.75}
        >
          <Crosshair size={14} color="#F43F5E" />
          <Text style={styles.todayBtnText}>Today</Text>
        </TouchableOpacity>
      </View>

      {/* Split Pinned Left Column + Horizontally Scrollable Timeline */}
      <View style={styles.chartSplitRow}>
        {/* Pinned Left Label Column */}
        <View style={[styles.leftCol, { width: leftWidth }]}>
          <View style={styles.leftHeader}>
            <Text style={styles.leftHeaderText}>TASKS</Text>
          </View>
          <View style={{ height: bodyH }}>
            {rows.map((r) => {
              if (r.kind === 'ms') {
                const pct = Math.round(r.m?.completion_percent ?? 0);
                const label = r.m ? r.m.title : 'Other tasks';
                return (
                  <TouchableOpacity
                    key={`ms-l-${r.key}`}
                    style={[styles.msLabelRow, { top: r.y, height: ROW_H }]}
                    onPress={() => toggleGroup(r.key)}
                    activeOpacity={0.75}
                  >
                    {r.collapsed ? (
                      <ChevronRight size={14} color="#94A3B8" />
                    ) : (
                      <ChevronDown size={14} color="#94A3B8" />
                    )}
                    <Text style={styles.msLabelText} numberOfLines={1}>
                      {label}
                    </Text>
                    {r.m && <Text style={styles.msPctText}>{pct}%</Text>}
                  </TouchableOpacity>
                );
              }
              const tone = TONE[r.t.status];
              return (
                <TouchableOpacity
                  key={`task-l-${r.key}`}
                  style={[
                    styles.taskLabelRow,
                    { top: r.y, height: ROW_H },
                    selectedTaskId === r.t.name && styles.taskLabelRowActive,
                  ]}
                  onPress={() => onOpen(r.t)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
                  <Text style={styles.taskLabelText} numberOfLines={1}>
                    {r.t.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Scrollable Right Timeline Grid & Bars */}
        <ScrollView
          ref={scrollerRef}
          horizontal
          style={{ flex: 1 }}
          showsHorizontalScrollIndicator
          onLayout={(e) => setViewportW(e.nativeEvent.layout.width)}
        >
          <View style={{ width }}>
            {/* Time Header */}
            <View style={styles.rightHeader}>
              {ticks.map((t) => (
                <Text key={`th-${t.x}`} style={[styles.tickLabel, { left: t.x + 5 }]}>
                  {t.label}
                </Text>
              ))}
            </View>

            {/* Body Rows & Bars */}
            <View style={{ width, height: bodyH, position: 'relative' }}>
              {/* Vertical Tick Lines */}
              {ticks.map((t) => (
                <View key={`gl-${t.x}`} style={[styles.gridLine, { left: t.x }]} />
              ))}

              {/* Today Line */}
              <View style={[styles.todayLine, { left: todayX }]} />

              {/* Row Bands, Summary Bars & Task Bars */}
              {rows.map((r) => {
                if (r.kind === 'ms') {
                  const pct = Math.round(r.m?.completion_percent ?? 0);
                  const msSpans = r.tasks.map((t) => spans.get(t.name)!);
                  const start = Math.min(...msSpans.map((x) => x.start));
                  const end = Math.max(...msSpans.map((x) => x.end));
                  const barLeft = xOf(start);
                  const barW = Math.max(xOf(end + 1) - barLeft, 6);
                  return (
                    <View
                      key={`ms-r-${r.key}`}
                      style={[styles.msTimelineRow, { top: r.y, height: ROW_H }]}
                    >
                      <View style={[styles.msSummaryTrack, { left: barLeft, width: barW }]}>
                        <View style={[styles.msSummaryFill, { width: `${pct}%` }]} />
                      </View>
                    </View>
                  );
                }

                const t = r.t;
                const tone = TONE[t.status];
                const overdue =
                  Boolean(t.end_date || t.due_date) && r.span.end < today && t.status !== 'Done';
                const x = xOf(r.span.start);
                const w = Math.max((r.span.end - r.span.start + 1) * ppd, 10);
                const active = selectedTaskId === t.name;

                return (
                  <View
                    key={`task-r-${r.key}`}
                    style={[styles.taskTimelineRow, { top: r.y, height: ROW_H }]}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        if (active) {
                          onOpen(t);
                        } else {
                          setSelectedTaskId(t.name);
                        }
                      }}
                      activeOpacity={0.8}
                      style={[
                        styles.taskBar,
                        {
                          left: x,
                          width: w,
                          height: BAR_H,
                          top: (ROW_H - BAR_H) / 2,
                          backgroundColor: r.span.estimated ? tone.light : tone.bar,
                        },
                        active && styles.taskBarActive,
                      ]}
                    />
                    {overdue && (
                      <View
                        style={[
                          styles.overdueDot,
                          { left: x + w + 4, top: ROW_H / 2 - 4 },
                        ]}
                      />
                    )}
                  </View>
                );
              })}

              {/* Dependency Arrows (only for selected task) */}
              {arrows.length > 0 && (
                <Svg
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFillObject, { zIndex: 15 }]}
                  width={width}
                  height={bodyH}
                >
                  <Defs>
                    <Marker
                      id="vl-gantt-open"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <Path d="M0,0 L8,4 L0,8 z" fill="#F59E0B" />
                    </Marker>
                    <Marker
                      id="vl-gantt-done"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <Path d="M0,0 L8,4 L0,8 z" fill="#10B981" />
                    </Marker>
                  </Defs>
                  {arrows.map((a) => (
                    <Path
                      key={a.key}
                      d={a.d}
                      fill="none"
                      stroke={a.done ? '#10B981' : '#F59E0B'}
                      strokeWidth={1.5}
                      markerEnd={`url(#vl-gantt-${a.done ? 'done' : 'open'})`}
                    />
                  ))}
                </Svg>
              )}
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Selected Task Info Strip (replaces desktop hover tooltip on mobile touchscreens) */}
      {inspectedTask && (
        <View style={styles.tooltipStrip}>
          <View style={styles.tooltipHeader}>
            <Text style={styles.tooltipTitle} numberOfLines={2}>
              {inspectedTask.title}
            </Text>
            <TouchableOpacity
              onPress={() => setSelectedTaskId(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={15} color="#94A3B8" />
            </TouchableOpacity>
          </View>
          {inspectedSpan && (
            <Text style={styles.tooltipMeta}>
              {fmt(inspectedSpan.start)} → {fmt(inspectedSpan.end)}
            </Text>
          )}
          <Text style={styles.tooltipMeta}>
            {inspectedTask.status} · {inspectedAssignee}
          </Text>
          {inspectedBlockers.length > 0 && (
            <Text style={styles.tooltipBlocker}>
              Waiting on: {inspectedBlockers.map((b) => b.title).join(', ')}
            </Text>
          )}
          {inspectedSpan?.estimated && (
            <Text style={styles.tooltipHint}>
              Dates estimated — open the task to set Start & End.
            </Text>
          )}
          <TouchableOpacity
            style={styles.tooltipOpenBtn}
            onPress={() => onOpen(inspectedTask)}
            activeOpacity={0.8}
          >
            <Text style={styles.tooltipOpenText}>Open task</Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Legend */}
      <View style={styles.legendRow}>
        {(
          [
            ['Done', '#10B981'],
            ['In progress', '#6366F1'],
            ['In review', '#FBBF24'],
            ['Not started', '#94A3B8'],
          ] as const
        ).map(([lbl, dotColor]) => (
          <View key={lbl} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: dotColor }]} />
            <Text style={styles.legendText}>{lbl}</Text>
          </View>
        ))}
        <Text style={styles.legendNote}>
          Lighter bar = dates not set yet · Tap a bar to see links & details
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    color: '#64748B',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  zoomGroup: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 2,
  },
  zoomBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  zoomBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  zoomText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  zoomTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  todayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFF1F2',
  },
  todayBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#BE123C',
  },
  chartSplitRow: {
    flexDirection: 'row',
  },
  leftCol: {
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  leftHeader: {
    height: HEAD_H,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  leftHeaderText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#94A3B8',
  },
  msLabelRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    backgroundColor: '#F8FAFC',
  },
  msLabelText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  msPctText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  taskLabelRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 14,
    paddingRight: 8,
    backgroundColor: '#FFFFFF',
  },
  taskLabelRowActive: {
    backgroundColor: '#EEF2FF',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  taskLabelText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: '#334155',
  },
  rightHeader: {
    height: HEAD_H,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    position: 'relative',
  },
  tickLabel: {
    position: 'absolute',
    top: (HEAD_H - 14) / 2,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  gridLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#F1F5F9',
  },
  todayLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: '#FB7185',
    zIndex: 8,
  },
  msTimelineRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.7)',
    justifyContent: 'center',
  },
  msSummaryTrack: {
    position: 'absolute',
    height: 6,
    borderRadius: 99,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  msSummaryFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: '#0F0FBD',
  },
  taskTimelineRow: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  taskBar: {
    position: 'absolute',
    borderRadius: 99,
    zIndex: 16,
  },
  taskBarActive: {
    borderWidth: 2,
    borderColor: '#0F0FBD',
  },
  overdueDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F43F5E',
    zIndex: 16,
  },
  tooltipStrip: {
    backgroundColor: '#0F172A',
    padding: 12,
    gap: 4,
  },
  tooltipHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  tooltipTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tooltipMeta: {
    fontSize: 11.5,
    color: '#CBD5E1',
  },
  tooltipBlocker: {
    fontSize: 11.5,
    color: '#FCD34D',
    fontWeight: '600',
  },
  tooltipHint: {
    fontSize: 11,
    color: '#94A3B8',
  },
  tooltipOpenBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F0FBD',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tooltipOpenText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  legendNote: {
    fontSize: 11,
    color: '#94A3B8',
  },
});
