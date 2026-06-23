'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { useLenisContainer } from '../../hooks/useLenis';
import { motion, AnimatePresence } from 'framer-motion';

import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useAllTeamTasks } from '../_hooks/useTeamTasks';
import { useUserMeta, useIsTeamLead, useCurrentUserId } from '../../hooks/usePermissions';
import { TeamTaskService } from '../_services/team-task-service';

import { IconRenderer } from '../../forumshift1/_components/IconRenderer';
import { AvailableIconName } from '../../forumshift1/_types/forums';
import { Timestamp } from 'firebase/firestore';
import { CreateTeamTaskModal } from './CreateTeamTaskModal';
import { TeamTaskDetailModal } from './TeamTaskDetailModal';
import { useTeamsStore } from '@/app/Teams/_stores/teams-store';
import { Team, TeamTask } from '../_types/team.types';
import { GlobalUserAvatar } from '../../components/GlobalUserAvatar';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Member {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  type: string;
}

interface Props {
  activeTaskId: string | null;
  onTaskSelect: (taskId: string | null) => void;
  onTeamSelect: (teamId: string) => void;
  onBack: () => void;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const TEAM_COLORS = [
  'bg-purple-600', 'bg-orange-500', 'bg-blue-600', 'bg-teal-600',
  'bg-yellow-500', 'bg-green-600', 'bg-red-600', 'bg-pink-600',
  'bg-indigo-600', 'bg-cyan-600',
];

const PRIORITY_CONFIG = {
  high: { dot: 'bg-red-500', label: 'High', badge: 'bg-red-500/20 text-red-400 border-red-500/30' },
  medium: { dot: 'bg-amber-500', label: 'Medium', badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  low: { dot: 'bg-emerald-500', label: 'Low', badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const STATUS_CONFIG = {
  todo:        { label: 'To Do',       cls: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30' },
  in_progress: { label: 'In Progress', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  review:      { label: 'Review',      cls: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  done:        { label: 'Done',        cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const PAGE = 20;

// ── Helpers ───────────────────────────────────────────────────────────────────

function getTeamColor(team: Team, idx: number): string {
  return team.metadata?.color ?? TEAM_COLORS[idx % TEAM_COLORS.length];
}

function getPrimaryTask(teamId: string, byTeam: Record<string, TeamTask[]>): TeamTask | null {
  const tasks = byTeam[teamId] ?? [];
  if (!tasks.length) return null;
  const w = { high: 3, medium: 2, low: 1 } as const;
  const active = tasks.filter(t => t.status !== 'done');
  if (active.length) {
    return active.sort((a, b) => {
      if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
      if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
      return w[b.priority] - w[a.priority];
    })[0];
  }
  return tasks[0];
}

function fmtDate(ts?: Timestamp): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function isToday(ts?: Timestamp): boolean {
  if (!ts) return false;
  const d = ts.toDate(), now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function isTomorrow(ts?: Timestamp): boolean {
  if (!ts) return false;
  const d = ts.toDate(), t = new Date();
  t.setDate(t.getDate() + 1);
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export default function TeamAllocationDashboard({ activeTaskId, onTaskSelect, onTeamSelect, onBack }: Props) {
  const { isAdmin } = useUserMeta();
  const isTeamLead = useIsTeamLead();
  const currentUserId = useCurrentUserId();
  const teams = useTeamsStore(s => s.teams);
  const { invitedUsers } = useGlobalUserData();
  const { tasks: allTasks, loading: tasksLoading } = useAllTeamTasks();

  const [leftSearch, setLeftSearch] = useState('');
  const [leftSort, setLeftSort] = useState<'alpha' | 'completed' | 'incomplete'>('alpha');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ teamId: string; top: number } | null>(null);
  const [taskHover, setTaskHover] = useState<{ task: TeamTask; team: Team; x: number; y: number } | null>(null);
  const [tableSearch, setTableSearch] = useState('');
  const [tableSort, setTableSort] = useState<'dueDate' | 'priority' | 'alpha' | 'completed' | 'incomplete'>('dueDate');
  const [showTableSortMenu, setShowTableSortMenu] = useState(false);
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | 'todo' | 'in_progress' | 'review' | 'done'>('all');
  const [showTaskFilterMenu, setShowTaskFilterMenu] = useState(false);
  const [tableVisible, setTableVisible] = useState(PAGE);
  const [taskVisible, setTaskVisible] = useState(PAGE);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [tableWrapperEl, setTableWrapperEl] = useState<HTMLDivElement | null>(null);
  const [taskListWrapperEl, setTaskListWrapperEl] = useState<HTMLDivElement | null>(null);

  useLenisContainer(tableWrapperEl, { duration: 0.8, wheelMultiplier: 0.8 });
  useLenisContainer(taskListWrapperEl, { duration: 0.8, wheelMultiplier: 0.8 });
  const [createModalTeamId, setCreateModalTeamId] = useState<string | undefined>();

  const allMembers = useMemo<Member[]>(() => {
    if (!invitedUsers) return [];
    return Object.entries(invitedUsers).map(([id, u]: [string, any]) => ({
      id,
      name: u.name && u.name !== '-' ? u.name : (u.email?.split('@')[0] ?? id),
      type: u.type ?? 'Member',
      email: u.email ?? '',
      profileImage: u.profileImage ?? undefined,
    }));
  }, [invitedUsers]);

  const totalMembers = allMembers.length;

  const sortedTeams = useMemo(() =>
    [...teams].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)),
    [teams]
  );

  const byTeam = useMemo(() =>
    allTasks.reduce((acc, t) => {
      acc[t.teamId] = [...(acc[t.teamId] ?? []), t];
      return acc;
    }, {} as Record<string, TeamTask[]>),
    [allTasks]
  );

  const memberById = useMemo(() =>
    allMembers.reduce((acc, m) => { acc[m.id] = m; return acc; }, {} as Record<string, Member>),
    [allMembers]
  );

  const leftFiltered = useMemo(() => {
    const filtered = sortedTeams.filter(t =>
      !leftSearch.trim() || t.teamName.toLowerCase().includes(leftSearch.toLowerCase())
    );
    if (leftSort === 'alpha') return [...filtered].sort((a, b) => a.teamName.localeCompare(b.teamName));
    if (leftSort === 'completed') return [...filtered].sort((a, b) =>
      (byTeam[b.id] ?? []).filter(t => t.status === 'done').length -
      (byTeam[a.id] ?? []).filter(t => t.status === 'done').length
    );
    // incomplete
    return [...filtered].sort((a, b) =>
      (byTeam[b.id] ?? []).filter(t => t.status !== 'done').length -
      (byTeam[a.id] ?? []).filter(t => t.status !== 'done').length
    );
  }, [sortedTeams, leftSearch, leftSort, byTeam]);

  const tableTaskRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    let rows = allTasks
      .map(task => {
        const teamIdx = sortedTeams.findIndex(t => t.id === task.teamId);
        const team = sortedTeams[teamIdx];
        if (!team) return null;
        if (q && !team.teamName.toLowerCase().includes(q) && !task.title.toLowerCase().includes(q)) return null;
        return { task, team, teamIdx };
      })
      .filter(Boolean) as { task: TeamTask; team: Team; teamIdx: number }[];

    const w = { high: 3, medium: 2, low: 1 } as const;
    switch (tableSort) {
      case 'dueDate':
        rows = rows.sort((a, b) =>
          ((a.task.dueDate as any)?.seconds ?? Infinity) - ((b.task.dueDate as any)?.seconds ?? Infinity)
        );
        break;
      case 'priority':
        rows = rows.sort((a, b) => w[b.task.priority] - w[a.task.priority]);
        break;
      case 'alpha':
        rows = rows.sort((a, b) => a.task.title.localeCompare(b.task.title));
        break;
      case 'completed':
        rows = rows.sort((a, b) => (b.task.status === 'done' ? 1 : 0) - (a.task.status === 'done' ? 1 : 0));
        break;
      case 'incomplete':
        rows = rows.sort((a, b) => (a.task.status !== 'done' ? 1 : 0) - (b.task.status !== 'done' ? 1 : 0));
        break;
    }
    return rows;
  }, [allTasks, sortedTeams, tableSearch, tableSort]);

  const rightTasks = useMemo(() => {
    let base = [...allTasks];
    if (taskStatusFilter !== 'all') base = base.filter(t => t.status === taskStatusFilter);
    if (taskSearch.trim()) base = base.filter(t => t.title.toLowerCase().includes(taskSearch.toLowerCase()));
    return base;
  }, [allTasks, taskStatusFilter, taskSearch]);

  const dueTodayTasks = useMemo(() => allTasks.filter(t => t.status !== 'done' && isToday(t.dueDate)), [allTasks]);
  const dueTomorrowTasks = useMemo(() => allTasks.filter(t => t.status !== 'done' && isTomorrow(t.dueDate)), [allTasks]);
  const completedTodayTasks = useMemo(() => allTasks.filter(t => t.status === 'done' && isToday(t.updatedAt)), [allTasks]);

  const activeTask = activeTaskId ? allTasks.find(t => t.id === activeTaskId) ?? null : null;

  // Reset visible count when filters change
  useEffect(() => { setTableVisible(PAGE); }, [tableSearch, tableSort]);
  useEffect(() => { setTaskVisible(PAGE); }, [taskSearch, taskStatusFilter]);

  // Infinite scroll — load next batch when near bottom
  useEffect(() => {
    const el = tableWrapperEl;
    if (!el) return;
    const onScroll = () => {
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120)
        setTableVisible(v => Math.min(v + PAGE, tableTaskRows.length));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [tableWrapperEl, tableTaskRows.length]);

  useEffect(() => {
    const el = taskListWrapperEl;
    if (!el) return;
    const onScroll = () => {
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120)
        setTaskVisible(v => Math.min(v + PAGE, rightTasks.length));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [taskListWrapperEl, rightTasks.length]);

  const pct = (team: Team) =>
    totalMembers ? Math.round((team.teamMembers?.length ?? 0) / totalMembers * 100) : 0;

  const teamIcon = (team: Team) =>
    team.metadata?.iconName ? (
      <IconRenderer config={{ iconName: team.metadata.iconName as AvailableIconName, size: 12, color: 'white' }} />
    ) : (
      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    );

  return (
    <div className="flex h-full">

        {/* ── Left: Teams sidebar ── */}
        <div className="w-[22vw] flex-shrink-0 bg-zinc-900/50 border-r border-zinc-800 flex flex-col">

          {/* Header */}
          <div className="p-4 flex-shrink-0 space-y-3">

            {/* Title — navigates to /Teams */}
            <button
              onClick={onBack}
              className="flex items-center gap-2 group w-full"
            >
              <svg className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              <h2 className="font-semibold text-zinc-100 group-hover:text-white transition-colors">Teams</h2>

            </button>

            {/* Search + sort menu */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search teams..."
                  value={leftSearch}
                  onChange={e => setLeftSearch(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500/50 text-sm"
                />
                <AnimatePresence>
                  {leftSearch && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ duration: 0.15 }}
                      onClick={() => setLeftSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 transition-colors"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* 3-dot sort menu */}
              <div className="relative flex-shrink-0">
                <motion.button
                  onClick={() => setShowSortMenu(v => !v)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-1.5 text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="5" r="1.5" />
                    <circle cx="12" cy="12" r="1.5" />
                    <circle cx="12" cy="19" r="1.5" />
                  </svg>
                </motion.button>

                <AnimatePresence>
                  {showSortMenu && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowSortMenu(false)} />
                      <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: -6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: -6 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="absolute left-full top-0 ml-2 w-44 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 z-20 overflow-hidden"
                      >
                        <div className="px-2.5 pt-2.5 pb-1">
                          <p className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider">Sort by</p>
                        </div>
                        {([
                          { key: 'alpha', label: 'Alphabetical', desc: 'A to Z', icon: 'M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4' },
                          { key: 'completed', label: 'Most Completed', desc: 'Tasks done first', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
                          { key: 'incomplete', label: 'Most Pending', desc: 'Open tasks first', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
                        ] as const).map(({ key, label, desc, icon }) => (
                          <button
                            key={key}
                            onClick={() => { setLeftSort(key); setShowSortMenu(false); }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-all mx-0 my-0.5 text-left ${
                              leftSort === key
                                ? 'bg-zinc-800 text-zinc-100'
                                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                            }`}
                          >
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
                            </svg>
                            <div>
                              <div className="text-xs font-medium leading-tight">{label}</div>
                              <div className="text-[9px] text-zinc-600">{desc}</div>
                            </div>
                            {leftSort === key && (
                              <svg className="w-3 h-3 ml-auto text-zinc-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Cards list */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2" style={{ scrollbarWidth: 'thin' }}>
            {sortedTeams.length === 0 ? (
              /* Skeleton */
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="bg-zinc-800/40 border border-zinc-700/40 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-zinc-700/60 animate-pulse" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-zinc-700/60 rounded animate-pulse w-3/4" />
                        <div className="h-2.5 bg-zinc-800/80 rounded animate-pulse w-1/2" />
                      </div>
                      <div className="h-3 w-6 bg-zinc-700/40 rounded animate-pulse" />
                    </div>
                    <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div className="h-full w-1/3 bg-zinc-700/60 rounded-full animate-pulse" />
                    </div>
                    <div className="flex justify-between">
                      <div className="h-2.5 w-10 bg-zinc-800/60 rounded animate-pulse" />
                      <div className="h-2.5 w-14 bg-zinc-800/60 rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : leftFiltered.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-10 text-zinc-600 text-xs"
              >
                No teams match your search
              </motion.div>
            ) : (
              <AnimatePresence mode="popLayout">
                {leftFiltered.map((team, idx) => {
                  const teamTasks = byTeam[team.id] ?? [];
                  const totalTasks = teamTasks.length;
                  const doneTasks = teamTasks.filter(t => t.status === 'done').length;
                  const incompleteTasks = teamTasks.filter(t => t.status !== 'done').length;
                  const progress = totalTasks > 0 ? Math.round(doneTasks / totalTasks * 100) : 0;
                  const task = getPrimaryTask(team.id, byTeam);
                  const color = getTeamColor(team, idx);
                  const memberCount = team.teamMembers?.length ?? 0;
                  return (
                    <motion.div
                      key={team.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2, delay: idx * 0.03 }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onMouseEnter={e => setHoverInfo({ teamId: team.id, top: (e.currentTarget as HTMLElement).getBoundingClientRect().top })}
                      onMouseLeave={() => setHoverInfo(null)}
                    >
                      <button
                        onClick={() => onTeamSelect(team.id)}
                        className="w-full text-left bg-zinc-800/40 hover:bg-zinc-800/60 border border-zinc-700/40 hover:border-zinc-600/50 rounded-lg p-3 transition-all duration-200"
                      >
                        {/* Name row */}
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0 pr-1">
                            <div
                              className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${color}`}
                              style={team.metadata?.color ? { backgroundColor: team.metadata.color } : undefined}
                            >
                              {teamIcon(team)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-zinc-100 text-sm truncate">{team.teamName}</h4>
                              {task
                                ? <p className="text-xs text-zinc-500 truncate">{task.title}</p>
                                : <p className="text-xs text-zinc-700">No active task</p>
                              }
                            </div>
                          </div>
                          <span className="text-xs text-zinc-500 font-medium flex-shrink-0">{progress}%</span>
                        </div>

                        {/* Progress bar */}
                        <div className="mb-2.5">
                          <div className="w-full bg-zinc-700/50 rounded-full h-1.5">
                            <motion.div
                              className="h-1.5 rounded-full bg-gradient-to-r from-zinc-400 to-zinc-300"
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 0.6, ease: 'easeOut', delay: idx * 0.04 }}
                            />
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                          <div className="flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197" />
                            </svg>
                            <span>{memberCount}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-600">{doneTasks} done</span>
                            {incompleteTasks > 0 && <span className="text-amber-600">{incompleteTasks} left</span>}
                          </div>
                        </div>
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </div>

      {/* ── Content area ── */}
      <main className="w-[78vw] flex gap-4 p-6 h-full overflow-hidden">

        {/* ── Center: Allocation table ── */}
        <div className="flex-1 min-w-0 flex flex-col bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden">
          <div className="flex-shrink-0 px-4 py-2.5 border-b border-zinc-700/30 flex items-center justify-between">
            <div>
              <div className="text-lg text-white/90 font-bold">Task Allocation [{tableTaskRows.length} Tasks]</div>
              {/* <div className="text-sm font-bold text-zinc-100">{tableTaskRows.length} Tasks</div> */}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search tasks / teams..."
                  value={tableSearch}
                  onChange={e => setTableSearch(e.target.value)}
                  className="pl-7 pr-3 py-1.5 bg-zinc-800/50 border border-zinc-600/30 rounded-lg text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-400/50 w-full"
                />
              </div>
              {/* 3-dot table sort menu */}
              <div className="relative flex-shrink-0">
                <motion.button
                  onClick={() => setShowTableSortMenu(v => !v)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-1.5 text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
                  </svg>
                </motion.button>
                <AnimatePresence>
                  {showTableSortMenu && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowTableSortMenu(false)} />
                      <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: -6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: -6 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="absolute right-0 top-full mt-1 w-48 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 z-20 overflow-hidden"
                      >
                        <div className="px-2.5 pt-2.5 pb-1">
                          <p className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider">Sort tasks by</p>
                        </div>
                        {([
                          { key: 'dueDate',    label: 'Due Date',     desc: 'Earliest first',   icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
                          { key: 'priority',   label: 'Priority',     desc: 'High first',        icon: 'M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12' },
                          { key: 'alpha',      label: 'Alphabetical', desc: 'A to Z',            icon: 'M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4' },
                          { key: 'completed',  label: 'Completed',    desc: 'Done tasks first',  icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
                          { key: 'incomplete', label: 'Incomplete',   desc: 'Open tasks first',  icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
                        ] as const).map(({ key, label, desc, icon }) => (
                          <button
                            key={key}
                            onClick={() => { setTableSort(key); setShowTableSortMenu(false); }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-all my-0.5 text-left ${
                              tableSort === key ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                            }`}
                          >
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
                            </svg>
                            <div>
                              <div className="text-xs font-medium leading-tight">{label}</div>
                              <div className="text-[9px] text-zinc-600">{desc}</div>
                            </div>
                            {tableSort === key && (
                              <svg className="w-3 h-3 ml-auto text-zinc-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div ref={setTableWrapperEl} className="flex-1 overflow-y-auto min-h-0">
          <div>
            <table className="w-full">
              <thead className="sticky top-0 bg-zinc-900/90 backdrop-blur-sm z-10">
                <tr className="border-b border-zinc-700/30">
                  {['Team', 'Task', 'Assigned', '% Allocated', 'Task Owner', 'Due', 'Status'].map(h => (
                    <th key={h} className="text-left px-3 py-2.5 text-xs font-medium text-zinc-500 whitespace-nowrap first:pl-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence mode="wait">
                  {tasksLoading && (
                    <motion.tr
                      key="table-skeleton"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ display: 'contents' }}
                    >
                      {[...Array(6)].map((_, i) => (
                        <tr key={i} className="border-b border-zinc-800/30">
                          <td className="pl-4 pr-3 py-3">
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-md bg-zinc-800 animate-pulse" />
                              <div className="h-2.5 w-14 rounded bg-zinc-800 animate-pulse" />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="h-2.5 w-28 rounded bg-zinc-800 animate-pulse mb-1.5" />
                            <div className="h-2 w-20 rounded bg-zinc-800/60 animate-pulse" />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex -space-x-1">
                              {[...Array(3)].map((_, j) => (
                                <div key={j} className="w-4 h-4 rounded-full bg-zinc-800 animate-pulse ring-1 ring-zinc-900" />
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-2 rounded-full bg-zinc-800 animate-pulse" />
                              <div className="h-2 w-6 rounded bg-zinc-800 animate-pulse" />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex -space-x-1">
                              {[...Array(2)].map((_, j) => (
                                <div key={j} className="w-4 h-4 rounded-full bg-zinc-800 animate-pulse ring-1 ring-zinc-900" />
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="h-2.5 w-12 rounded bg-zinc-800 animate-pulse" />
                          </td>
                          <td className="px-3 py-3">
                            <div className="h-5 w-16 rounded-full bg-zinc-800 animate-pulse" />
                          </td>
                        </tr>
                      ))}
                    </motion.tr>
                  )}
                </AnimatePresence>
                {!tasksLoading && tableTaskRows.slice(0, tableVisible).map(({ task, team, teamIdx }, rowIdx) => {
                  const color = getTeamColor(team, teamIdx);
                  const rep = team.teamRepresentative ? memberById[team.teamRepresentative] : null;
                  const teamMemberCount = team.teamMembers?.length ?? 0;
                  const allocPct = task.assignedToTeam
                    ? 100
                    : teamMemberCount > 0 && task.assignedTo.length > 0
                      ? Math.round((task.assignedTo.length / teamMemberCount) * 100)
                      : 0;
                  const completionsCount = task.completions?.length ?? 0;
                  const statusCfg = STATUS_CONFIG[task.status];

                  return (
                    <motion.tr
                      key={task.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: rowIdx * 0.04, ease: 'easeOut' }}
                      className="border-b border-zinc-800/30 hover:bg-zinc-800/20 transition-colors group cursor-pointer"
                      onMouseEnter={e => setTaskHover({ task, team, x: e.clientX, y: e.clientY })}
                      onMouseMove={e => setTaskHover(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)}
                      onMouseLeave={() => setTaskHover(null)}
                    >

                      {/* Team */}
                      <td className="pl-4 pr-3 py-3">
                        <button onClick={() => onTeamSelect(team.id)} className="flex items-center gap-1.5 hover:opacity-80 transition-opacity">
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 ${color}`}
                            style={team.metadata?.color ? { backgroundColor: team.metadata.color } : undefined}
                          >
                            {teamIcon(team)}
                          </div>
                          <span className="text-xs font-medium text-zinc-200 whitespace-nowrap max-w-[70px] truncate">{team.teamName}</span>
                        </button>
                      </td>

                      {/* Task */}
                      <td className="px-3 py-3 max-w-[180px]">
                        <button onClick={() => onTaskSelect(task.id)} className="flex items-start gap-1.5 text-left hover:opacity-80 transition-opacity">
                          <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_CONFIG[task.priority].dot}`} />
                          <div>
                            <div className="text-sm font-medium text-zinc-200 truncate max-w-[150px]">{task.title}</div>
                            {task.description && (
                              <div className="text-xs text-zinc-600 truncate max-w-[150px]">{task.description}</div>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Assigned */}
                      <td className="px-3 py-3">
                        {task.assignedToTeam ? (
                          <span className="text-xs text-zinc-500 italic">Whole team</span>
                        ) : task.assignedTo.length > 0 ? (
                          <div className="flex items-center -space-x-1">
                            {task.assignedTo.slice(0, 4).map(id => (
                              <GlobalUserAvatar key={id} userId={id} size="sm" showTooltip={false} className="ring-1 ring-zinc-900" />
                            ))}
                            {task.assignedTo.length > 4 && (
                              <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-[8px] text-zinc-400 flex-shrink-0 ring-1 ring-zinc-900">
                                +{task.assignedTo.length - 4}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-zinc-700">—</span>
                        )}
                      </td>

                      {/* % Allocated */}
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-2 bg-zinc-800 rounded-full overflow-hidden flex-shrink-0">
                            <motion.div
                              className={`h-full rounded-full ${color}`}
                              style={team.metadata?.color ? { backgroundColor: team.metadata.color } : undefined}
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(allocPct, 100)}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                            />
                          </div>
                          <span className="text-xs text-zinc-400 tabular-nums">{allocPct}%</span>
                        </div>
                      </td>

                      {/* Task Owner */}
                      <td className="px-3 py-3">
                        {(() => {
                          const ownerIds = task.assignedTo.length > 0 ? task.assignedTo : rep ? [rep.id] : [];
                          if (!ownerIds.length) return <span className="text-[10px] text-zinc-700">—</span>;
                          return (
                            <div className="flex items-center -space-x-1">
                              {ownerIds.slice(0, 4).map(id => (
                                <GlobalUserAvatar key={id} userId={id} size="sm" showTooltip={false} className="ring-1 ring-zinc-900" />
                              ))}
                              {ownerIds.length > 4 && (
                                <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-[8px] text-zinc-400 flex-shrink-0 ring-1 ring-zinc-900">
                                  +{ownerIds.length - 4}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Due */}
                      <td className="px-3 py-3 text-xs text-zinc-600 whitespace-nowrap">
                        {fmtDate(task.dueDate)}
                      </td>

                      {/* Status + completion */}
                      <td className="px-3 py-3">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${statusCfg.cls} inline-block`}>
                          {statusCfg.label}
                        </span>
                        {task.assignedTo.length > 0 && (
                          <div className="text-[10px] text-zinc-700 mt-0.5">
                            {completionsCount}/{task.assignedTo.length} done
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
                {!tasksLoading && tableTaskRows.length === 0 && (
                  <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                    <td colSpan={7} className="text-center py-12 text-xs text-zinc-700">
                      {tableSearch.trim() ? 'No tasks match your search' : 'No tasks allocated yet'}
                    </td>
                  </motion.tr>
                )}
              </tbody>
            </table>

            {!tasksLoading && tableVisible < tableTaskRows.length && (
              <div className="px-4 py-3 flex justify-center">
                <motion.div
                  className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-400 rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                />
              </div>
            )}

          </div>{/* /Lenis content */}
          </div>{/* /Lenis wrapper */}
        </div>

        {/* ── Right: Allocations overview + Tasks management ── */}
        <div className="w-72 flex-shrink-0 flex flex-col gap-3 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>

          {/* Current Task Allocations */}


          {/* Tasks Management */}
          <div className="flex-1 min-h-[200px] bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden flex flex-col">
            <div className="flex-shrink-0 px-3 py-2.5 border-b border-zinc-700/30 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-lg font-medium text-zinc-200">Tasks Management</div>
                  {/* <div className="text-[10px] text-zinc-500">Manage and organize your tasks</div> */}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <svg className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={taskSearch}
                    onChange={e => setTaskSearch(e.target.value)}
                    className="w-full pl-6 pr-2 py-1 bg-zinc-800/50 border border-zinc-600/30 rounded-lg text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none"
                  />
                </div>

                {/* 3-dot filter menu */}


                {isAdmin && (
                  <button
                    onClick={() => { setCreateModalTeamId(undefined); setShowCreateModal(true); }}
                    className="h-[30px] w-[30px] flex items-center justify-center bg-zinc-700 hover:bg-zinc-600 text-zinc-100 rounded-lg transition-colors flex-shrink-0"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                )}

                <div className="relative flex-shrink-0">
                  <button
                    onClick={() => setShowTaskFilterMenu(p => !p)}
                    className={`h-[30px] w-[30px] flex items-center justify-center rounded-lg transition-colors ${taskStatusFilter !== 'all' ? 'bg-zinc-700 text-zinc-200' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/60'}`}
                  >
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
                    </svg>
                  </button>
                  <AnimatePresence>
                    {showTaskFilterMenu && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setShowTaskFilterMenu(false)} />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.92, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.92, y: -4 }}
                          transition={{ duration: 0.13, ease: 'easeOut' }}
                          className="absolute right-0 top-full mt-1 w-36 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 z-20 overflow-hidden py-1"
                        >
                          {([
                            { key: 'all',         label: 'All',         dot: 'bg-zinc-500' },
                            { key: 'todo',        label: 'To Do',       dot: 'bg-zinc-400' },
                            { key: 'in_progress', label: 'In Progress', dot: 'bg-blue-400'  },
                            { key: 'review',      label: 'Review',      dot: 'bg-purple-400' },
                            { key: 'done',        label: 'Done',        dot: 'bg-emerald-400' },
                          ] as const).map(({ key, label, dot }) => (
                            <button
                              key={key}
                              onClick={() => { setTaskStatusFilter(key); setShowTaskFilterMenu(false); }}
                              className={`w-full flex items-center gap-2 px-3 py-1.5 text-left transition-colors ${taskStatusFilter === key ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dot}`} />
                              <span className="text-[10px]">{label}</span>
                              {taskStatusFilter === key && (
                                <svg className="w-2.5 h-2.5 ml-auto text-zinc-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </button>
                          ))}
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <div ref={setTaskListWrapperEl} className="flex-1 overflow-y-auto min-h-0">
            <div className="px-3 py-2 divide-y divide-zinc-700/40">
              <AnimatePresence mode="wait">
                {tasksLoading && (
                  <motion.div
                    key="task-skeleton"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-1.5 py-1"
                  >
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="bg-zinc-800/40 border border-zinc-700/50 rounded-lg overflow-hidden">
                        {/* Tags row skeleton */}
                        <div className="p-2 pb-0 flex items-center gap-1.5">
                          <div className="h-5 w-12 rounded bg-zinc-700/60 animate-pulse" />
                          <div className="h-5 w-16 rounded bg-zinc-700/60 animate-pulse" />
                        </div>
                        {/* Title skeleton */}
                        <div className="p-2 pb-1.5">
                          <div className="h-3 w-full rounded bg-zinc-700/60 animate-pulse mb-1.5" />
                          <div className="h-2.5 w-3/4 rounded bg-zinc-700/40 animate-pulse mb-2.5" />
                          {/* Avatars skeleton */}
                          <div className="flex -space-x-1">
                            {[...Array(3)].map((_, j) => (
                              <div key={j} className="w-6 h-6 rounded-full bg-zinc-700/60 animate-pulse ring-1 ring-zinc-800" />
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
              {!tasksLoading && rightTasks.slice(0, taskVisible).map((task, cardIdx) => {
                const priorityCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.low;
                const statusCfg = STATUS_CONFIG[task.status];
                const owners = task.assignedTo ?? [];
                const allUsersCompleted = task.isFullyCompleted || task.status === 'done';
                const currentUserHasCompleted = task.completions?.some((c: any) => c.userId === currentUserId) ?? false;
                const isCompleted = (isAdmin || isTeamLead) ? allUsersCompleted : currentUserHasCompleted;
                const dueDate = task.dueDate as any;
                const isOverdue = dueDate?.seconds ? new Date(dueDate.seconds * 1000) < new Date() && task.status !== 'done' : false;

                return (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: cardIdx * 0.05, ease: 'easeOut' }}
                    onClick={() => onTaskSelect(task.id)}
                    className={`group relative bg-zinc-800/40 backdrop-blur-sm border border-zinc-700/50 rounded-lg overflow-hidden cursor-pointer transition-all duration-200 hover:border-zinc-600/50 my-1.5 ${isCompleted ? 'opacity-70' : ''}`}
                  >
                    {/* Top tags row */}
                    <div className="p-2 pb-0">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium border ${priorityCfg.badge}`}>
                            <span className={`w-1 h-1 rounded-full ${priorityCfg.dot}`} />
                            {priorityCfg.label}
                          </span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${statusCfg.cls}`}>
                            {statusCfg.label}
                          </span>
                          {isOverdue && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border bg-red-500/20 text-red-400 border-red-500/30">
                              Overdue
                            </span>
                          )}
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); onTaskSelect(task.id); }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-1 rounded"
                        >
                          <svg className="w-3 h-3 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Title + description + bottom row */}
                    <div className="p-2">
                      <h4 className={`font-medium text-sm text-zinc-100 line-clamp-2 leading-tight mb-1 ${isCompleted ? 'line-through opacity-70' : ''}`}>
                        {task.title}
                      </h4>
                      {task.description && (
                        <p className="text-[10px] text-zinc-500 line-clamp-2 mb-2">{task.description}</p>
                      )}

                      {/* Bottom row: avatars + completion count */}
                      {owners.length > 0 && (
                        <div className="flex items-center justify-between">
                          <div className="flex -space-x-1">
                            {owners.slice(0, 4).map(uid => (
                              <GlobalUserAvatar key={uid} userId={uid} size="sm" showTooltip={false} className="ring-1 ring-zinc-800" />
                            ))}
                            {owners.length > 4 && (
                              <div className="w-6 h-6 bg-zinc-700 rounded-full flex items-center justify-center text-[10px] text-zinc-300 font-medium ring-1 ring-zinc-800">
                                +{owners.length - 4}
                              </div>
                            )}
                          </div>
                          {(isAdmin || isTeamLead) && owners.length > 1 && task.completions && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-700/50 text-zinc-400 border border-zinc-600/30">
                              {task.completions.length}/{owners.length}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              {!tasksLoading && rightTasks.length === 0 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="flex items-center justify-center py-8 text-xs text-zinc-700">No tasks found</motion.div>
              )}
              {!tasksLoading && taskVisible < rightTasks.length && (
                <div className="py-3 flex justify-center">
                  <motion.div
                    className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-400 rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  />
                </div>
              )}
            </div>{/* /Lenis content */}
            </div>{/* /Lenis wrapper */}

          </div>
        </div>
      </main>

      {/* ── Card hover tooltip ── */}
      <AnimatePresence>
        {hoverInfo && (() => {
          const team = sortedTeams.find(t => t.id === hoverInfo.teamId);
          if (!team) return null;
          const rep = team.teamRepresentative ? memberById[team.teamRepresentative] : null;
          const teamTasks = byTeam[team.id] ?? [];
          const lastTask = teamTasks.length > 0
            ? [...teamTasks].sort((a, b) => ((b.createdAt as any)?.seconds ?? 0) - ((a.createdAt as any)?.seconds ?? 0))[0]
            : null;
          const idx = sortedTeams.findIndex(t => t.id === team.id);
          const color = getTeamColor(team, idx);
          return (
            <motion.div
              key={hoverInfo.teamId}
              initial={{ opacity: 0, x: -8, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -8, scale: 0.96 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="fixed z-50 w-56 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-xl shadow-2xl shadow-black/50 p-3.5 pointer-events-none"
              style={{ top: Math.min(hoverInfo.top, window.innerHeight - 220), left: 'calc(22vw + 12px)' }}
            >
              {/* Team name */}
              <div className="flex items-center gap-2 mb-3">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}
                  style={team.metadata?.color ? { backgroundColor: team.metadata.color } : undefined}
                >
                  {teamIcon(team)}
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-100">{team.teamName}</div>
                  <div className="text-[10px] text-zinc-500">{team.teamMembers?.length ?? 0} members</div>
                </div>
              </div>

              {/* Representative */}
              <div className="mb-2.5">
                <div className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">Representative</div>
                {rep ? (
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center text-[9px] text-zinc-300 font-medium flex-shrink-0">
                      {rep.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-xs text-zinc-300">{rep.name}</span>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-700">No representative</span>
                )}
              </div>

              {/* Last assigned task */}
              <div>
                <div className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider mb-1">Last Assigned Task</div>
                {lastTask ? (
                  <div className="flex items-start gap-1.5">
                    <span className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${PRIORITY_CONFIG[lastTask.priority].dot}`} />
                    <div>
                      <div className="text-xs text-zinc-300 leading-tight">{lastTask.title}</div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full border mt-1 inline-block ${STATUS_CONFIG[lastTask.status].cls}`}>
                        {STATUS_CONFIG[lastTask.status].label}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-700">No tasks yet</span>
                )}
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ── Create task modal ── */}
      <CreateTeamTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        defaultTeamId={createModalTeamId}
      />

      {/* ── Task detail modal ── */}
      <TeamTaskDetailModal
        task={activeTask}
        isOpen={!!activeTask}
        onClose={() => onTaskSelect(null)}
      />

      {/* ── Task row hover tooltip ── */}
      <AnimatePresence>
        {taskHover && (
          <motion.div
            key={taskHover.task.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="fixed z-[9999] w-60 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-xl shadow-2xl shadow-black/50 p-3.5 pointer-events-none"
            style={{
              top: Math.min(taskHover.y + 12, window.innerHeight - 160),
              left: Math.min(taskHover.x + 12, window.innerWidth - 260),
            }}
          >
            <div className="flex items-start gap-1.5 mb-2">
              <span className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_CONFIG[taskHover.task.priority].dot}`} />
              <div className="text-xs font-semibold text-zinc-100 leading-tight">{taskHover.task.title}</div>
            </div>
            {taskHover.task.description && (
              <p className="text-[10px] text-zinc-500 mb-2 line-clamp-2">{taskHover.task.description}</p>
            )}
            <div className="text-[9px] text-zinc-600 uppercase tracking-wider mb-1">Owner</div>
            {(() => {
              const ownerIds = taskHover.task.assignedTo.length > 0
                ? taskHover.task.assignedTo
                : taskHover.team.teamRepresentative ? [taskHover.team.teamRepresentative] : [];
              if (!ownerIds.length) return <span className="text-[10px] text-zinc-700">—</span>;
              return (
                <div className="flex items-center -space-x-1">
                  {ownerIds.slice(0, 4).map(uid => (
                    <GlobalUserAvatar key={uid} userId={uid} size="xs" showTooltip={false} className="ring-1 ring-zinc-900" />
                  ))}
                  {ownerIds.length > 4 && (
                    <div className="w-4 h-4 rounded-full bg-zinc-700 ring-1 ring-zinc-900 flex items-center justify-center text-[8px] text-zinc-300">
                      +{ownerIds.length - 4}
                    </div>
                  )}
                </div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
