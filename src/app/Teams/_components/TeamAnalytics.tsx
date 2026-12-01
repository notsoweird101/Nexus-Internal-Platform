'use client';

import { useMemo, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ChartExportMenu from '@/app/Evals/_components/ChartExportMenu';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { Team, TeamTask } from '../_types/team.types';
import { CustomDatePicker } from './TeamTaskDetailModal';

interface Member { id: string; name: string; email: string; }

interface Props {
  team: Team;
  tasks: TeamTask[];
  memberById: Record<string, Member>;
  loading?: boolean;
  focusMemberId?: string | null;
  preset: string;
  customStart: string;
  customEnd: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDate(ts: any): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  return null;
}

function mondayOf(d: Date): Date {
  const r = new Date(d);
  r.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  r.setHours(0, 0, 0, 0);
  return r;
}

function weekLabel(d: Date): string {
  return mondayOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function shortName(name: string): string {
  const p = name.trim().split(' ');
  return p.length === 1 ? p[0].slice(0, 10) : `${p[0]} ${p[1][0]}.`;
}

function taskDoneDate(t: TeamTask): Date | null {
  const entry = (t.statusHistory ?? []).find(h => h.toStatus === 'done');
  return entry ? toDate(entry.changedAt) : (t.status === 'done' ? toDate(t.updatedAt) : null);
}

const TOOLTIP_WRAPPER: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  boxShadow: 'none',
  outline: 'none',
  padding: 0,
  zIndex: 9999,
};

const AXIS = {
  tick: { fill: '#52525b', fontSize: 10 },
  axisLine: { stroke: '#3f3f46' },
  tickLine: false,
} as const;

const GRID = { stroke: '#27272a', strokeDasharray: '3 3' } as const;

// ── Tooltips ──────────────────────────────────────────────────────────────────

function Tip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900/70 backdrop-blur-xl border border-zinc-700/60 rounded-lg px-3 py-2 shadow-2xl shadow-black/40 text-xs">
      {label && <p className="text-zinc-400 mb-1.5 font-medium">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color ?? p.fill }} />
          <span className="text-zinc-300">{p.name}:</span>
          <span className="text-zinc-100 font-semibold">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

function PieTip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900/70 backdrop-blur-xl border border-zinc-700/60 rounded-lg px-3 py-2 shadow-2xl shadow-black/40 text-xs">
      <p className="text-zinc-300">{payload[0].name}: <span className="text-zinc-100 font-semibold">{payload[0].value}</span></p>
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function ChartSkeleton({ type = 'bar' }: { type?: 'bar' | 'pie' | 'area' }) {
  const pulse = { opacity: [0.2, 0.5, 0.2] };
  const dur = { repeat: Infinity, duration: 1.6, ease: 'easeInOut' as const };

  if (type === 'pie') return (
    <div className="flex items-center justify-center h-full gap-4">
      <motion.div animate={pulse} transition={dur}
        className="w-28 h-28 rounded-full border-[20px] border-zinc-800" />
      <div className="flex flex-col gap-2">
        {[60, 80, 50].map((w, i) => (
          <motion.div key={i} animate={pulse} transition={{ ...dur, delay: i * 0.15 }}
            className="h-2.5 rounded-full bg-zinc-800" style={{ width: w }} />
        ))}
      </div>
    </div>
  );

  if (type === 'area') return (
    <div className="h-full flex flex-col gap-2 px-1 pb-6 pt-1">
      <motion.div animate={pulse} transition={dur} className="h-2 w-20 rounded-full bg-zinc-800 mb-1" />
      <div className="flex-1 flex items-end gap-1">
        {[35, 50, 40, 70, 55, 80, 65, 88, 72, 90].map((h, i) => (
          <motion.div key={i} animate={pulse} transition={{ ...dur, delay: i * 0.07 }}
            className="flex-1 bg-zinc-800 rounded-t" style={{ height: `${h}%` }} />
        ))}
      </div>
      <motion.div animate={pulse} transition={dur} className="h-2 w-full rounded-full bg-zinc-800/60" />
    </div>
  );

  return (
    <div className="h-full flex flex-col pb-6 pt-1">
      <motion.div animate={pulse} transition={dur} className="h-2 w-24 rounded-full bg-zinc-800 mb-3" />
      <div className="flex-1 flex items-end gap-2 px-1">
        {[55, 75, 40, 90, 60, 45, 80].map((h, i) => (
          <motion.div key={i} animate={pulse} transition={{ ...dur, delay: i * 0.1 }}
            className="flex-1 bg-zinc-800 rounded-t" style={{ height: `${h}%` }} />
        ))}
      </div>
      <motion.div animate={pulse} transition={dur} className="h-2 mt-2 w-full rounded-full bg-zinc-800/50" />
    </div>
  );
}

// ── Chart Card ────────────────────────────────────────────────────────────────

interface CardProps {
  title: string;
  height?: number;
  loading?: boolean;
  skeletonType?: 'bar' | 'pie' | 'area';
  data: Record<string, any>[];
  children: React.ReactNode;
  index?: number;
}

function ChartCard({ title, height = 220, loading, skeletonType = 'bar', data, children, index = 0 }: CardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <motion.div
      ref={cardRef}
      data-report-block
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.06, ease: 'easeOut' }}
      className="relative bg-zinc-900/40 border border-zinc-700/40 rounded-xl p-4 group/card"
      style={{ height }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-zinc-400 truncate pr-2">{title}</p>

        {/* 3-dot export menu (same as Evals section) */}
        <div className="flex-shrink-0 -mt-1 -mr-1" data-html2canvas-ignore>
          <ChartExportMenu title={title} chartRef={cardRef as React.RefObject<HTMLElement>} data={data} />
        </div>
      </div>

      {/* Chart area */}
      <div className="h-[calc(100%-28px)]">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="skel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full">
              <ChartSkeleton type={skeletonType} />
            </motion.div>
          ) : (
            <motion.div key="chart" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="h-full">
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ── Date Range Picker ─────────────────────────────────────────────────────────

const PRESETS = [
  { label: '1M', days: 30 },
  { label: '3M', days: 90 },
  { label: '6M', days: 180 },
  { label: '1Y', days: 365 },
  { label: 'All', days: null },
] as const;

export function RangeControl({
  active, onSelect, customStart, customEnd, onCustomStart, onCustomEnd,
}: {
  active: string;
  onSelect: (label: string) => void;
  customStart: string;
  customEnd: string;
  onCustomStart: (v: string) => void;
  onCustomEnd: (v: string) => void;
}) {
  const [openPicker, setOpenPicker] = useState<'start' | 'end' | null>(null);
  const fmt = (v: string) =>
    v ? new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : null;

  return (
    <div className="flex items-center gap-2 flex-shrink-0">
      <AnimatePresence>
        {active === 'Custom' && (
          <motion.div
            initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-1"
          >
            <div className="relative">
              <button
                onClick={() => setOpenPicker(o => (o === 'start' ? null : 'start'))}
                className={`px-2 py-1 bg-zinc-800/60 border rounded-lg text-[11px] transition-colors ${
                  openPicker === 'start' ? 'border-zinc-500 text-zinc-100' : 'border-zinc-700/40 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                {fmt(customStart) ?? 'Start'}
              </button>
              {openPicker === 'start' && (
                <CustomDatePicker value={customStart} onChange={onCustomStart} onClose={() => setOpenPicker(null)} align="right" />
              )}
            </div>
            <span className="text-zinc-600 text-[10px]">→</span>
            <div className="relative">
              <button
                onClick={() => setOpenPicker(o => (o === 'end' ? null : 'end'))}
                className={`px-2 py-1 bg-zinc-800/60 border rounded-lg text-[11px] transition-colors ${
                  openPicker === 'end' ? 'border-zinc-500 text-zinc-100' : 'border-zinc-700/40 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                {fmt(customEnd) ?? 'End'}
              </button>
              {openPicker === 'end' && (
                <CustomDatePicker value={customEnd} onChange={onCustomEnd} onClose={() => setOpenPicker(null)} align="right" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Segmented presets */}
      <div className="flex items-center gap-0.5 bg-zinc-800/60 border border-zinc-700/40 rounded-lg p-0.5">
        {PRESETS.map(p => (
          <button key={p.label} onClick={() => { onSelect(p.label); setOpenPicker(null); }}
            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
              active === p.label ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
            }`}>
            {p.label}
          </button>
        ))}
        <button
          onClick={() => { onSelect('Custom'); setOpenPicker('start'); }}
          className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
            active === 'Custom' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
          }`}>
          Custom
        </button>
      </div>
    </div>
  );
}

// ── Member chart helpers (scale to any team size) ────────────────────────────

function MiniLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-3 mb-1.5 flex-shrink-0">
      {items.map(i => (
        <span key={i.label} className="flex items-center gap-1.5 text-[10px] text-zinc-500">
          <span className="w-2 h-2 rounded-full" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Fixed-height viewport that scrolls when the per-member plot outgrows it. */
function ScrollPlot({ height, children }: { height: number; children: React.ReactElement }) {
  return (
    <div className="h-full overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Section ───────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-widest mb-3">{title}</p>
      {children}
    </div>
  );
}

// ── Donut chart (thin ring + center KPI + side legend) ───────────────────────
// Palette validated for the dark surface (CVD-safe adjacency, ≥3:1 contrast)

function DonutChart({ data, centerValue, centerLabel }: {
  data: { name: string; value: number; color: string }[];
  centerValue?: string | number;
  centerLabel: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="h-full flex items-center gap-4">
      {/* Ring */}
      <div className="relative h-full aspect-square flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data} dataKey="value"
              innerRadius="70%" outerRadius="88%"
              paddingAngle={2} cornerRadius={6}
              stroke="#18181b" strokeWidth={2}
              startAngle={90} endAngle={-270}
            >
              {data.map((e, i) => <Cell key={i} fill={e.color} />)}
            </Pie>
            <Tooltip content={<PieTip />} wrapperStyle={TOOLTIP_WRAPPER} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-xl font-bold text-zinc-100 leading-none tabular-nums">{centerValue ?? total}</p>
          <p className="text-[9px] text-zinc-500 uppercase tracking-wider mt-1">{centerLabel}</p>
        </div>
      </div>
      {/* Legend with values — identity never rides on color alone */}
      <div className="flex-1 min-w-0 space-y-2">
        {data.map(d => (
          <div key={d.name} className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
            <span className="text-zinc-400 truncate flex-1">{d.name}</span>
            <span className="text-zinc-200 font-semibold tabular-nums">{d.value}</span>
            <span className="text-zinc-600 tabular-nums w-8 text-right">
              {total ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function TeamAnalytics({ team, tasks, memberById, loading, focusMemberId, preset, customStart, customEnd }: Props) {
  const memberIds = focusMemberId ? [focusMemberId] : (team.teamMembers ?? []);

  const filtered = useMemo(() => {
    if (preset === 'All') return tasks;
    let start: Date, end: Date = new Date();
    if (preset === 'Custom') {
      if (!customStart || !customEnd) return tasks;
      start = new Date(customStart);
      end = new Date(customEnd + 'T23:59:59');
    } else {
      const days = PRESETS.find(p => p.label === preset)?.days ?? 180;
      start = new Date(Date.now() - (days ?? 180) * 86400000);
    }
    return tasks.filter(t => { const d = toDate(t.createdAt); return d && d >= start && d <= end; });
  }, [tasks, preset, customStart, customEnd]);

  // ── Team-level data ────────────────────────────────────────────────────────

  const statusDist = useMemo(() => {
    const c: Record<string, number> = { todo: 0, in_progress: 0, review: 0, done: 0 };
    for (const t of filtered) c[t.status] = (c[t.status] ?? 0) + 1;
    // Slice order validated so no CVD-confusable hues sit adjacent
    return [
      { name: 'Todo',        value: c.todo,        color: '#d97706' },
      { name: 'In Progress', value: c.in_progress,  color: '#3b82f6' },
      { name: 'Done',        value: c.done,         color: '#059669' },
      { name: 'Review',      value: c.review,       color: '#a855f7' },
    ].filter(d => d.value > 0);
  }, [filtered]);

  const priorityDist = useMemo(() => {
    const c: Record<string, number> = { high: 0, medium: 0, low: 0 };
    for (const t of filtered) c[t.priority] = (c[t.priority] ?? 0) + 1;
    return [
      { name: 'High',   value: c.high,   color: '#ef4444' },
      { name: 'Medium', value: c.medium, color: '#d97706' },
      { name: 'Low',    value: c.low,    color: '#059669' },
    ].filter(d => d.value > 0);
  }, [filtered]);

  const onTimeDist = useMemo(() => {
    let onTime = 0, late = 0, noDue = 0;
    for (const t of filtered) {
      if (t.status !== 'done') continue;
      const due = toDate(t.dueDate); if (!due) { noDue++; continue; }
      const done = taskDoneDate(t);   if (!done) { noDue++; continue; }
      done <= due ? onTime++ : late++;
    }
    return [
      { name: 'On Time',     value: onTime, color: '#059669' },
      { name: 'Late',        value: late,   color: '#ef4444' },
      { name: 'No Due Date', value: noDue,  color: '#71717a' },
    ].filter(d => d.value > 0);
  }, [filtered]);

  const completionOverTime = useMemo(() => {
    type B = { week: string; date: Date; Created: number; Completed: number };
    const map = new Map<string, B>();
    for (const t of filtered) {
      const cr = toDate(t.createdAt);
      if (cr) {
        const l = weekLabel(cr);
        if (!map.has(l)) map.set(l, { week: l, date: mondayOf(cr), Created: 0, Completed: 0 });
        map.get(l)!.Created++;
      }
      const dn = taskDoneDate(t);
      if (dn) {
        const l = weekLabel(dn);
        if (!map.has(l)) map.set(l, { week: l, date: mondayOf(dn), Created: 0, Completed: 0 });
        map.get(l)!.Completed++;
      }
    }
    const buckets = [...map.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
    if (buckets.length < 2) {
      return buckets.map(({ week, Created, Completed }) => ({ week, Created, Completed }));
    }
    // Fill weeks with no activity with zeros so the curve is continuous
    const byLabel = new Map(buckets.map(b => [b.week, b]));
    const out: { week: string; Created: number; Completed: number }[] = [];
    const cur = new Date(buckets[0].date);
    const end = buckets[buckets.length - 1].date;
    while (cur <= end) {
      const label = weekLabel(cur);
      const b = byLabel.get(label);
      out.push({ week: label, Created: b?.Created ?? 0, Completed: b?.Completed ?? 0 });
      cur.setDate(cur.getDate() + 7);
    }
    return out;
  }, [filtered]);

  const cycleTimeDist = useMemo(() => {
    const b: Record<string, number> = { '≤1d': 0, '2-3d': 0, '4-7d': 0, '8-14d': 0, '15-30d': 0, '30d+': 0 };
    for (const t of filtered) {
      if (t.status !== 'done') continue;
      const cr = toDate(t.createdAt), dn = taskDoneDate(t);
      if (!cr || !dn) continue;
      const days = (dn.getTime() - cr.getTime()) / 86400000;
      if      (days <= 1)  b['≤1d']++;
      else if (days <= 3)  b['2-3d']++;
      else if (days <= 7)  b['4-7d']++;
      else if (days <= 14) b['8-14d']++;
      else if (days <= 30) b['15-30d']++;
      else                 b['30d+']++;
    }
    return Object.entries(b).map(([range, Tasks]) => ({ range, Tasks }));
  }, [filtered]);

  const tagFrequency = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of filtered) for (const tag of t.tags ?? []) c[tag] = (c[tag] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([tag, count]) => ({ tag, count }));
  }, [filtered]);

  // ── Member-level data ──────────────────────────────────────────────────────

  const memberAssigned = useMemo(() =>
    memberIds.map(id => {
      const m = memberById[id]; const name = m ? shortName(m.name) : id.slice(0, 8);
      const assigned = filtered.filter(t => t.assignedTo.includes(id));
      const completed = assigned.filter(t => (t.completions ?? []).some(c => c.userId === id)).length;
      return { name, Assigned: assigned.length, Completed: completed, Active: assigned.filter(t => t.status !== 'done').length };
    }).sort((a, b) => b.Assigned - a.Assigned),
  [filtered, memberIds, memberById]);

  const memberOnTime = useMemo(() =>
    memberIds.map(id => {
      const m = memberById[id]; const name = m ? shortName(m.name) : id.slice(0, 8);
      const done = filtered.filter(t => t.status === 'done' && t.assignedTo.includes(id) && t.dueDate);
      if (!done.length) return { name, 'On-Time %': 0 };
      const onTime = done.filter(t => { const due = toDate(t.dueDate); const dn = taskDoneDate(t); return due && dn && dn <= due; }).length;
      return { name, 'On-Time %': Math.round(onTime / done.length * 100) };
    }).sort((a, b) => b['On-Time %'] - a['On-Time %']),
  [filtered, memberIds, memberById]);

  const memberCycleTime = useMemo(() =>
    memberIds.map(id => {
      const m = memberById[id]; const name = m ? shortName(m.name) : id.slice(0, 8);
      const done = filtered.filter(t => t.status === 'done' && t.assignedTo.includes(id));
      if (!done.length) return { name, 'Avg Days': 0 };
      const total = done.reduce((s, t) => { const cr = toDate(t.createdAt); const dn = taskDoneDate(t); return cr && dn ? s + (dn.getTime() - cr.getTime()) / 86400000 : s; }, 0);
      return { name, 'Avg Days': Math.round(total / done.length * 10) / 10 };
    }).sort((a, b) => (a['Avg Days'] || Infinity) - (b['Avg Days'] || Infinity)),
  [filtered, memberIds, memberById]);

  const memberPriority = useMemo(() =>
    memberIds.map(id => {
      const m = memberById[id]; const name = m ? shortName(m.name) : id.slice(0, 8);
      const a = filtered.filter(t => t.assignedTo.includes(id));
      return { name, High: a.filter(t => t.priority === 'high').length, Medium: a.filter(t => t.priority === 'medium').length, Low: a.filter(t => t.priority === 'low').length };
    }).sort((a, b) => (b.High + b.Medium + b.Low) - (a.High + a.Medium + a.Low)),
  [filtered, memberIds, memberById]);

  const memberStatusDist = useMemo(() =>
    memberIds.map(id => {
      const m = memberById[id]; const name = m ? shortName(m.name) : id.slice(0, 8);
      const a = filtered.filter(t => t.assignedTo.includes(id));
      return { name, Todo: a.filter(t => t.status === 'todo').length, 'In Progress': a.filter(t => t.status === 'in_progress').length, Review: a.filter(t => t.status === 'review').length, Done: a.filter(t => t.status === 'done').length };
    }).sort((a, b) =>
      (b.Todo + b['In Progress'] + b.Review + b.Done) - (a.Todo + a['In Progress'] + a.Review + a.Done)
    ),
  [filtered, memberIds, memberById]);

  // ── Member chart sizing: rows grow with team size, scroll past the cap ─────
  const memberRows = Math.max(memberIds.length, 1);
  const rowPlot = (perRow: number) => memberRows * perRow + 8;
  const rowCard = (perRow: number, legend = false) =>
    Math.min(rowPlot(perRow) + 64 + (legend ? 20 : 0), 380);

  // ── Summary stats ──────────────────────────────────────────────────────────

  const totalDone = filtered.filter(t => t.status === 'done').length;
  const completionRate = filtered.length ? Math.round(totalDone / filtered.length * 100) : 0;
  const avgCycle = useMemo(() => {
    const valid = filtered.filter(t => { const cr = toDate(t.createdAt); const dn = taskDoneDate(t); return cr && dn; });
    if (!valid.length) return 0;
    const total = valid.reduce((s, t) => { const cr = toDate(t.createdAt)!; const dn = taskDoneDate(t)!; return s + (dn.getTime() - cr.getTime()) / 86400000; }, 0);
    return Math.round(total / valid.length * 10) / 10;
  }, [filtered]);

  // ── Empty state ────────────────────────────────────────────────────────────

  const isEmpty = !loading && !filtered.length;

  // ── PDF report (whole team, or the focused member) ─────────────────────────
  const reportRef = useRef<HTMLDivElement>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const generateReport = async () => {
    if (!reportRef.current || generatingReport) return;
    setGeneratingReport(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      // @ts-ignore — html2pdf.js ships no types
      const html2pdf = (await import('html2pdf.js')).default;

      const focusName = focusMemberId ? (memberById[focusMemberId]?.name ?? 'Member') : null;
      const reportTitle = focusName
        ? `${focusName} — Analytics Report (${team.teamName})`
        : `${team.teamName} — Team Analytics Report`;
      const rangeLabel = preset === 'Custom'
        ? `${customStart || '…'} to ${customEnd || '…'}`
        : preset === 'All' ? 'All time' : `Last ${preset}`;

      const wrapper = document.createElement('div');
      wrapper.style.fontFamily = 'Arial, sans-serif';
      wrapper.style.color = '#000';

      const h1 = document.createElement('h1');
      h1.textContent = reportTitle;
      h1.style.cssText = 'font-size:18px;text-align:center;margin-bottom:4px;';
      wrapper.appendChild(h1);

      const sub = document.createElement('p');
      sub.textContent = `Range: ${rangeLabel} · Generated ${new Date().toLocaleDateString('en-GB')}`;
      sub.style.cssText = 'font-size:11px;text-align:center;color:#555;margin-bottom:16px;';
      wrapper.appendChild(sub);

      const blocks = reportRef.current.querySelectorAll<HTMLElement>('[data-report-block]');
      for (const block of Array.from(blocks)) {
        const canvas = await html2canvas(block, { backgroundColor: '#18181b', scale: 2, useCORS: true });
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/png');
        img.style.cssText = 'width:100%;margin-bottom:12px;';
        wrapper.appendChild(img);
      }

      const safe = (s: string) => s.replace(/\s+/g, '-').toLowerCase();
      // The library implements pagebreak but omits it from its public types.
      const pdf = html2pdf();
      const pdfOptions: Parameters<typeof pdf.set>[0] & { pagebreak: { mode: string[] } } = {
          margin: 0.4,
          filename: `analytics-${safe(focusName ?? team.teamName)}.pdf`,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 1, useCORS: true },
          jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['avoid-all'] },
        };
      await pdf
        .set(pdfOptions)
        .from(wrapper)
        .save();
    } catch (e) {
      console.error('Report generation failed:', e);
    } finally {
      setGeneratingReport(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Scrollable area — stats header scrolls with the charts */}
      <div ref={reportRef} className="flex-1 overflow-y-auto min-h-0 p-5 space-y-8" style={{ scrollbarWidth: 'none' }}>

        {/* Summary stats + report */}
        <div className="flex items-stretch gap-3" data-report-block>
          <div className="flex-1 grid grid-cols-4 divide-x divide-zinc-800/60 bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden">
            {[
              { label: 'Total Tasks', value: filtered.length },
              { label: 'Completed', value: totalDone },
              { label: 'Completion Rate', value: `${completionRate}%` },
              { label: 'Avg Cycle Time', value: avgCycle ? `${avgCycle}d` : '—' },
            ].map(({ label, value }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
                className="px-4 py-3"
              >
                <p className="text-[10px] text-zinc-600 uppercase tracking-wider whitespace-nowrap">{label}</p>
                <p className="text-lg font-bold text-zinc-100 mt-0.5 tabular-nums">{value}</p>
              </motion.div>
            ))}
          </div>
          <button
            onClick={generateReport}
            disabled={generatingReport || isEmpty}
            data-html2canvas-ignore
            className="flex flex-col items-center justify-center gap-1 px-4 bg-zinc-900/40 border border-zinc-700/40 rounded-xl text-zinc-400 hover:text-zinc-200 hover:border-zinc-600/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={focusMemberId ? 'Generate PDF report for this member' : 'Generate PDF report for the whole team'}
          >
            {generatingReport ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              </svg>
            )}
            <span className="text-[10px] font-medium whitespace-nowrap">
              {generatingReport ? 'Generating…' : 'Report'}
            </span>
          </button>
        </div>

        {isEmpty ? (
          <div className="flex items-center justify-center h-48 text-zinc-600 text-sm">
            No tasks in this date range.
          </div>
        ) : (
          <>
            {/* ── Overview donuts ── */}
            <Section title="Team Overview">
              <div className="grid grid-cols-3 gap-4">
                <ChartCard title="Status Distribution" height={220} loading={loading} skeletonType="pie" data={statusDist} index={0}>
                  <DonutChart data={statusDist} centerLabel="Tasks" />
                </ChartCard>

                <ChartCard title="Priority Breakdown" height={220} loading={loading} skeletonType="pie" data={priorityDist} index={1}>
                  <DonutChart data={priorityDist} centerLabel="Tasks" />
                </ChartCard>

                <ChartCard title="On-Time Delivery (Done Tasks)" height={220} loading={loading} skeletonType="pie" data={onTimeDist} index={2}>
                  {onTimeDist.length ? (
                    <DonutChart
                      data={onTimeDist}
                      centerLabel="On Time"
                      centerValue={`${Math.round(
                        ((onTimeDist.find(d => d.name === 'On Time')?.value ?? 0) /
                          onTimeDist.reduce((s, d) => s + d.value, 0)) * 100
                      )}%`}
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-zinc-600 text-xs">No completed tasks with due dates</div>
                  )}
                </ChartCard>
              </div>
            </Section>

            {/* ── Completion timeline ── */}
            <Section title="Tasks Created vs Completed (Weekly)">
              <ChartCard title="Trend" height={240} loading={loading} skeletonType="area" data={completionOverTime} index={3}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={completionOverTime} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                    <defs>
                      <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gD" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...GRID} />
                    <XAxis dataKey="week" {...AXIS} />
                    <YAxis {...AXIS} allowDecimals={false} />
                    <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ stroke: '#52525b', strokeWidth: 1 }} />
                    <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10, color: '#a1a1aa' }} />
                    <Area type="monotone" dataKey="Created"   stroke="#3b82f6" strokeWidth={2} fill="url(#gC)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
                    <Area type="monotone" dataKey="Completed" stroke="#10b981" strokeWidth={2} fill="url(#gD)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
            </Section>

            {/* ── Cycle time + Tags ── */}
            <Section title="Cycle Time & Tag Frequency">
              <div className="grid grid-cols-2 gap-4">
                <ChartCard title="Cycle Time Distribution (completed tasks)" height={220} loading={loading} data={cycleTimeDist} index={4}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cycleTimeDist} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                      <CartesianGrid {...GRID} vertical={false} />
                      <XAxis dataKey="range" {...AXIS} />
                      <YAxis {...AXIS} allowDecimals={false} />
                      <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="Tasks" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Top Tags" height={220} loading={loading} data={tagFrequency} index={5}>
                  {tagFrequency.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={tagFrequency} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 16 }}>
                        <CartesianGrid {...GRID} horizontal={false} />
                        <XAxis type="number" {...AXIS} allowDecimals={false} />
                        <YAxis type="category" dataKey="tag" {...AXIS} width={75} />
                        <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                        <Bar dataKey="count" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-zinc-600 text-xs">No tags assigned</div>
                  )}
                </ChartCard>
              </div>
            </Section>

            {/* ── Member: Assigned / Completed / Active ── */}
            <Section title="Member Performance — Assigned / Completed / Active">
              <ChartCard title="Task Assignment Overview" height={rowCard(46, true)} loading={loading} data={memberAssigned} index={6}>
                <div className="h-full flex flex-col">
                  <MiniLegend items={[
                    { label: 'Assigned',  color: '#6366f1' },
                    { label: 'Completed', color: '#059669' },
                    { label: 'Active',    color: '#d97706' },
                  ]} />
                  <div className="flex-1 min-h-0">
                    <ScrollPlot height={rowPlot(46)}>
                      <BarChart data={memberAssigned} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barGap={2}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" {...AXIS} width={84} interval={0} axisLine={false} />
                        <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                        <Bar dataKey="Assigned"  fill="#6366f1" barSize={9} radius={[0, 4, 4, 0]} />
                        <Bar dataKey="Completed" fill="#059669" barSize={9} radius={[0, 4, 4, 0]} />
                        <Bar dataKey="Active"    fill="#d97706" barSize={9} radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ScrollPlot>
                  </div>
                </div>
              </ChartCard>
            </Section>

            {/* ── Member: Delivery quality ── */}
            <Section title="Member Delivery Quality">
              <div className="grid grid-cols-2 gap-4">
                <ChartCard title="On-Time Delivery Rate (%)" height={rowCard(30)} loading={loading} data={memberOnTime} index={7}>
                  <ScrollPlot height={rowPlot(30)}>
                    <BarChart data={memberOnTime} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                      <XAxis type="number" hide domain={[0, 100]} />
                      <YAxis type="category" dataKey="name" {...AXIS} width={84} interval={0} axisLine={false} />
                      <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="On-Time %" fill="#059669" barSize={12} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ScrollPlot>
                </ChartCard>

                <ChartCard title="Avg Cycle Time (days)" height={rowCard(30)} loading={loading} data={memberCycleTime} index={8}>
                  <ScrollPlot height={rowPlot(30)}>
                    <BarChart data={memberCycleTime} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" {...AXIS} width={84} interval={0} axisLine={false} />
                      <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="Avg Days" fill="#3b82f6" barSize={12} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ScrollPlot>
                </ChartCard>
              </div>
            </Section>

            {/* ── Member: Priority mix + Status distribution ── */}
            <Section title="Member Workload Breakdown">
              <div className="grid grid-cols-2 gap-4">
                <ChartCard title="Priority Mix" height={rowCard(30, true)} loading={loading} data={memberPriority} index={9}>
                  <div className="h-full flex flex-col">
                    <MiniLegend items={[
                      { label: 'High',   color: '#ef4444' },
                      { label: 'Medium', color: '#d97706' },
                      { label: 'Low',    color: '#059669' },
                    ]} />
                    <div className="flex-1 min-h-0">
                      <ScrollPlot height={rowPlot(30)}>
                        <BarChart data={memberPriority} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                          <XAxis type="number" hide />
                          <YAxis type="category" dataKey="name" {...AXIS} width={84} interval={0} axisLine={false} />
                          <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                          <Bar dataKey="High"   stackId="a" fill="#ef4444" barSize={12} />
                          <Bar dataKey="Medium" stackId="a" fill="#d97706" barSize={12} />
                          <Bar dataKey="Low"    stackId="a" fill="#059669" barSize={12} radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ScrollPlot>
                    </div>
                  </div>
                </ChartCard>

                <ChartCard title="Status Distribution" height={rowCard(30, true)} loading={loading} data={memberStatusDist} index={10}>
                  <div className="h-full flex flex-col">
                    <MiniLegend items={[
                      { label: 'Todo',        color: '#d97706' },
                      { label: 'In Progress', color: '#3b82f6' },
                      { label: 'Done',        color: '#059669' },
                      { label: 'Review',      color: '#a855f7' },
                    ]} />
                    <div className="flex-1 min-h-0">
                      <ScrollPlot height={rowPlot(30)}>
                        <BarChart data={memberStatusDist} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                          <XAxis type="number" hide />
                          <YAxis type="category" dataKey="name" {...AXIS} width={84} interval={0} axisLine={false} />
                          <Tooltip content={<Tip />} wrapperStyle={TOOLTIP_WRAPPER} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                          <Bar dataKey="Todo"        stackId="b" fill="#d97706" barSize={12} />
                          <Bar dataKey="In Progress" stackId="b" fill="#3b82f6" barSize={12} />
                          <Bar dataKey="Done"        stackId="b" fill="#059669" barSize={12} />
                          <Bar dataKey="Review"      stackId="b" fill="#a855f7" barSize={12} radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ScrollPlot>
                    </div>
                  </div>
                </ChartCard>
              </div>
            </Section>
          </>
        )}
      </div>
    </div>
  );
}
