'use client';

import { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useLenisContainer } from '@/app/hooks/useLenis';
import { useTeamsStore } from '@/app/Teams/_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useAllTeamTasks } from '../_hooks/useTeamTasks';
import { useUserMeta } from '../../hooks/usePermissions';
import { Team, TeamTask } from '../_types/team.types';
import { IconRenderer } from '../../forumshift1/_components/IconRenderer';
import { AvailableIconName } from '../../forumshift1/_types/forums';
import { Timestamp } from 'firebase/firestore';
import { CreateTeamTaskModal } from './CreateTeamTaskModal';
import { TeamTaskDetailModal } from './TeamTaskDetailModal';
import { EditTeamModal } from './EditTeamModal';
import { GlobalUserAvatar } from '../../components/GlobalUserAvatar';
import { TeamAnalytics, RangeControl } from './TeamAnalytics';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Member {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  type: string;
}

interface Props {
  teamId: string;
  taskId: string | null;
  onBack: () => void;
  onTaskSelect: (taskId: string | null) => void;
  readOnly?: boolean;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const TEAM_COLORS = [
  'bg-purple-600', 'bg-orange-500', 'bg-blue-600', 'bg-teal-600',
  'bg-yellow-500', 'bg-green-600', 'bg-red-600', 'bg-pink-600',
  'bg-indigo-600', 'bg-cyan-600',
];

const PRIORITY_CONFIG = {
  high:   { dot: 'bg-red-500',     label: 'High',   badge: 'bg-red-500/20 text-red-400 border-red-500/30' },
  medium: { dot: 'bg-amber-500',   label: 'Medium', badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  low:    { dot: 'bg-emerald-500', label: 'Low',    badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const STATUS_CONFIG = {
  todo:        { label: 'Todo',        cls: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  in_progress: { label: 'In Progress', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  review:      { label: 'Review',      cls: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  done:        { label: 'Done',        cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const PAGE_SIZE = 15;
const W = { high: 3, medium: 2, low: 1 } as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(ts?: Timestamp): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getTeamColor(team: Team, idx: number) {
  return team.metadata?.color ?? TEAM_COLORS[idx % TEAM_COLORS.length];
}

function getPrimaryTask(teamId: string, byTeam: Record<string, TeamTask[]>): TeamTask | null {
  const tasks = byTeam[teamId] ?? [];
  if (!tasks.length) return null;
  const active = tasks.filter(t => t.status !== 'done');
  if (active.length) {
    return active.sort((a, b) => {
      if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
      if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
      return W[b.priority] - W[a.priority];
    })[0];
  }
  return tasks[0];
}

function teamIcon(team: Team) {
  return team.metadata?.iconName ? (
    <IconRenderer config={{ iconName: team.metadata.iconName as AvailableIconName, size: 12, color: 'white' }} />
  ) : (
    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TeamDetailView({ teamId, taskId, onBack, onTaskSelect, readOnly }: Props) {
  const router = useRouter();
  const teams = useTeamsStore(s => s.teams);
  const addTeamMember    = useTeamsStore(s => s.addTeamMember);
  const removeTeamMember = useTeamsStore(s => s.removeTeamMember);
  const deleteTeamAction = useTeamsStore(s => s.deleteTeam);
  const syncTeamBoard    = useTeamsStore(s => s.syncTeamBoard);
  const { invitedUsers } = useGlobalUserData();
  const { tasks: allTasks, loading: tasksLoading } = useAllTeamTasks();
  const { isAdmin, isTeamLead } = useUserMeta();

  // ── Sidebar state ────────────────────────────────────────────────────────
  const [leftSearch, setLeftSearch]               = useState('');
  const [leftSort, setLeftSort]                   = useState<'alpha' | 'completed' | 'incomplete'>('alpha');
  const [showSortMenu, setShowSortMenu]           = useState(false);
  const [memberWidgetSearch, setMemberWidgetSearch] = useState('');
  const [showMemberManager, setShowMemberManager] = useState(false);
  const [removingId, setRemovingId]               = useState<string | null>(null);
  const [hoverInfo, setHoverInfo]                 = useState<{ memberId: string; top: number } | null>(null);

  // ── Lenis scroll refs (members widget + table) ───────────────────────────
  const membersListRef = useRef<HTMLDivElement>(null);
  const addMembersRef  = useRef<HTMLDivElement>(null);
  const tableBodyRef   = useRef<HTMLDivElement>(null);
  useLenisContainer(membersListRef.current);
  useLenisContainer(addMembersRef.current);
  useLenisContainer(tableBodyRef.current);
  // ── Table / analytics tab ────────────────────────────────────────────────
  const [activeTab, setActiveTab]   = useState<'tasks' | 'analytics'>('tasks');
  const [tableSort, setTableSort]   = useState<'dueDate' | 'priority' | 'alpha' | 'status'>('dueDate');
  const [sortDir, setSortDir]       = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  // Analytics date range (control lives on the tab row)
  const [rangePreset, setRangePreset] = useState('6M');
  const [rangeStart, setRangeStart]   = useState('');
  const [rangeEnd, setRangeEnd]       = useState('');

  // ── Header menus / modals ─────────────────────────────────────────────────
  const [memberSearch, setMemberSearch]     = useState('');
  const [addingId, setAddingId]             = useState<string | null>(null);
  const [showCreate, setShowCreate]         = useState(false);
  const [showDotsMenu, setShowDotsMenu]     = useState(false);
  const [showEditModal, setShowEditModal]   = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [isDeleting, setIsDeleting]         = useState(false);
  const [globalSearch, setGlobalSearch]     = useState('');
  const [showGlobalResults, setShowGlobalResults] = useState(false);
  // Explicit person pick from the search dropdown (disambiguates same-name users)
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // ── Derived data ──────────────────────────────────────────────────────────

  const team = useMemo(() => teams.find(t => t.id === teamId) ?? null, [teams, teamId]);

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

  const memberById = useMemo(() =>
    allMembers.reduce((acc, m) => { acc[m.id] = m; return acc; }, {} as Record<string, Member>),
    [allMembers]
  );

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

  const leftFiltered = useMemo(() => {
    const q = leftSearch.trim().toLowerCase();
    const filtered = sortedTeams.filter(t => !q || t.teamName.toLowerCase().includes(q));
    if (leftSort === 'alpha')
      return [...filtered].sort((a, b) => a.teamName.localeCompare(b.teamName));
    if (leftSort === 'completed')
      return [...filtered].sort((a, b) =>
        (byTeam[b.id] ?? []).filter(t => t.status === 'done').length -
        (byTeam[a.id] ?? []).filter(t => t.status === 'done').length
      );
    return [...filtered].sort((a, b) =>
      (byTeam[b.id] ?? []).filter(t => t.status !== 'done').length -
      (byTeam[a.id] ?? []).filter(t => t.status !== 'done').length
    );
  }, [sortedTeams, leftSearch, leftSort, byTeam]);

  const thisTeamTasks = useMemo(() =>
    allTasks.filter(t => t.teamId === teamId),
    [allTasks, teamId]
  );

  const filteredTeamMembers = useMemo(() => {
    const q = memberWidgetSearch.trim().toLowerCase();
    return (team?.teamMembers ?? []).filter(id => {
      if (!q) return true;
      const m = memberById[id];
      return m?.name.toLowerCase().includes(q) || m?.email.toLowerCase().includes(q);
    });
  }, [team?.teamMembers, memberById, memberWidgetSearch]);

  const tableRows = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    let rows = thisTeamTasks.filter(t => {
      if (selectedMemberId) return t.assignedTo.includes(selectedMemberId);
      if (!q) return true;
      if (t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)) return true;
      // Match tasks by assigned member name/email too
      return t.assignedTo.some(id => {
        const m = memberById[id];
        return !!m && (m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
      });
    });
    switch (tableSort) {
      case 'dueDate':
        rows = [...rows].sort((a, b) =>
          ((a.dueDate as any)?.seconds ?? Infinity) - ((b.dueDate as any)?.seconds ?? Infinity));
        break;
      case 'priority':
        rows = [...rows].sort((a, b) => W[b.priority] - W[a.priority]);
        break;
      case 'alpha':
        rows = [...rows].sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'status':
        rows = [...rows].sort((a, b) => a.status.localeCompare(b.status));
        break;
    }
    if (sortDir === 'desc') rows.reverse();
    return rows;
  }, [thisTeamTasks, globalSearch, tableSort, sortDir, memberById, selectedMemberId]);

  const nonMembers = useMemo(() => {
    const set = new Set(team?.teamMembers ?? []);
    const q = memberSearch.toLowerCase();
    return allMembers.filter(m => !set.has(m.id) &&
      (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
    );
  }, [allMembers, team, memberSearch]);

  const rep = useMemo(() =>
    team?.teamRepresentative ? memberById[team.teamRepresentative] ?? null : null,
    [team, memberById]
  );

  const teamIdx = sortedTeams.findIndex(t => t.id === teamId);
  const teamColorCls  = team?.metadata?.color ? '' : TEAM_COLORS[Math.max(0, teamIdx) % TEAM_COLORS.length];
  const teamColorStyle = team?.metadata?.color ? { backgroundColor: team.metadata.color } : undefined;

  const activeTask = taskId ? allTasks.find(t => t.id === taskId) ?? null : null;

  const completedCount = thisTeamTasks.filter(t => t.status === 'done').length;
  const completionRate = thisTeamTasks.length > 0 ? Math.round(completedCount / thisTeamTasks.length * 100) : 0;

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { tasks: [], members: [] };
    return {
      tasks: thisTeamTasks.filter(t => t.title.toLowerCase().includes(q)).slice(0, 5),
      members: (team?.teamMembers ?? [])
        .map(id => memberById[id])
        .filter(m => m && (m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)))
        .slice(0, 5),
    };
  }, [globalSearch, thisTeamTasks, team?.teamMembers, memberById]);

  // Team member matching the search query (drives user-focused analytics).
  // An explicit pick from the dropdown wins over the text match.
  const focusMember = useMemo(() => {
    if (!team) return null;
    if (selectedMemberId && (team.teamMembers ?? []).includes(selectedMemberId)) {
      return memberById[selectedMemberId] ?? null;
    }
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    const id = (team.teamMembers ?? []).find(i => {
      const m = memberById[i];
      return !!m && (m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
    });
    return id ? memberById[id] : null;
  }, [globalSearch, team, memberById, selectedMemberId]);

  useEffect(() => { setCurrentPage(1); }, [globalSearch, tableSort, sortDir, teamId, selectedMemberId]);
  useEffect(() => { setSelectedMemberId(null); }, [teamId]);
  useEffect(() => { syncTeamBoard(teamId); }, [teamId]);

  const handleHeaderSort = (key: typeof tableSort) => {
    if (tableSort === key) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setTableSort(key);
      setSortDir('asc');
    }
  };

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleAddMember = async (memberId: string) => {
    setAddingId(memberId);
    try { await addTeamMember(teamId, memberId); }
    finally { setAddingId(null); }
  };

  const handleRemoveMember = async (memberId: string) => {
    setRemovingId(memberId);
    try { await removeTeamMember(teamId, memberId); }
    finally { setRemovingId(null); }
  };

  const handleDeleteTeam = async () => {
    setIsDeleting(true);
    try {
      await deleteTeamAction(teamId);
      onBack();
    } finally {
      setIsDeleting(false);
    }
  };

  if (!team) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-600 text-sm">
        Team not found.
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-full w-full">

      {/* ── Left sidebar ── */}
      <div className="w-[22vw] flex-shrink-0 bg-zinc-950/60 border-r border-zinc-800 flex flex-col overflow-hidden p-3 gap-3">

        {/* Header: "Teams" → /Teams */}
        <div className="flex-shrink-0 px-1 pt-1">
          <button
            onClick={() => router.push('/Teams')}
            className="flex items-center gap-2 group"
          >
            <svg className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span className="font-semibold text-zinc-100 group-hover:text-white transition-colors text-sm">Teams</span>
          </button>
        </div>

        {/* Widget 1: All Teams */}
        <div className="flex-shrink-0 bg-zinc-900/70 border border-zinc-700/40 rounded-xl overflow-hidden">
          <div className="px-3 pt-3 pb-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">All Teams</span>
              <span className="text-[10px] text-zinc-600 bg-zinc-800/60 px-1.5 py-px rounded-full">{sortedTeams.length}</span>
            </div>
            {/* Search */}
            <div className="flex items-center gap-2 px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/40 rounded-lg focus-within:border-zinc-600/60 transition-colors">
              <svg className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search teams..."
                value={leftSearch}
                onChange={e => setLeftSearch(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
              <AnimatePresence>
                {leftSearch && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => setLeftSearch('')}
                    className="flex-shrink-0 flex items-center justify-center text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Compact team cards */}
          <div className="max-h-[35vh] overflow-y-auto scrollbar-hide px-3 py-2">
            {sortedTeams.length === 0 ? (
              <motion.div key="skeleton" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1 pt-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-2 px-2 py-2 rounded-lg bg-zinc-800/30">
                    <div className="w-7 h-7 rounded-md bg-zinc-700/60 animate-pulse flex-shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-2.5 bg-zinc-700/60 rounded animate-pulse w-3/4" />
                      <div className="h-3.5 bg-zinc-800/80 rounded animate-pulse w-2/5" />
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : leftFiltered.length === 0 ? (
              <motion.p
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="text-center py-6 text-zinc-700 text-xs"
              >
                No teams match
              </motion.p>
            ) : (
              <AnimatePresence mode="popLayout">
                {leftFiltered.map((t, idx) => {
                  const repName = t.teamRepresentative ? (memberById[t.teamRepresentative]?.name ?? null) : null;
                  const color = getTeamColor(t, idx);
                  const isCurrent = t.id === teamId;
                  return (
                    <motion.div
                      key={t.id}
                      layout
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ duration: 0.18, delay: idx * 0.02 }}
                    >
                      {idx > 0 && <div className="h-px bg-zinc-700/40 mx-1 my-1" />}
                      <div
                        onClick={() => router.push(`/Teams?Teams_id=${t.id}`)}
                        className={`relative flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all group/row ${
                          isCurrent ? 'bg-zinc-700/50' : 'bg-zinc-800/30 hover:bg-zinc-800/60'
                        }`}
                      >
                        <span className="absolute left-0 inset-y-1.5 w-0.5 rounded-r bg-zinc-500/0 group-hover/row:bg-zinc-500/60 transition-colors" />
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${color}`}
                          style={t.metadata?.color ? { backgroundColor: t.metadata.color } : undefined}
                        >
                          {teamIcon(t)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-zinc-200 text-xs font-medium truncate leading-tight">{t.teamName}</p>
                          <p className="text-zinc-500 text-[10px] truncate leading-tight mt-0.5">
                            {repName ?? `${t.teamMembers?.length ?? 0} members`}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </div>

        {/* Widget 2: Team Members */}
        <div className="flex-1 min-h-0 bg-zinc-900/70 border border-zinc-700/40 rounded-xl overflow-hidden flex flex-col">

          {/* Header */}
          <div className="px-3 pt-3 pb-3 flex-shrink-0 border-b border-zinc-800/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Members</span>
              <span className="text-[10px] text-zinc-600 bg-zinc-800/60 px-1.5 py-px rounded-full">{team.teamMembers?.length ?? 0}</span>
            </div>
            {/* Search + gear */}
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2 px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/40 rounded-lg focus-within:border-zinc-600/60 transition-colors">
                <svg className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search members..."
                  value={memberWidgetSearch}
                  onChange={e => setMemberWidgetSearch(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
                <AnimatePresence>
                  {memberWidgetSearch && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                      onClick={() => setMemberWidgetSearch('')}
                      className="flex-shrink-0 flex items-center justify-center text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
              {(isAdmin || isTeamLead) && (
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setShowMemberManager(v => !v)}
                  className={`p-2.5 rounded-lg border transition-colors flex-shrink-0 ${
                    showMemberManager
                      ? 'bg-zinc-700/60 border-zinc-600/50 text-zinc-200'
                      : 'bg-zinc-800/60 border-zinc-700/40 text-zinc-500 hover:text-zinc-300 hover:border-zinc-600/50'
                  }`}
                >
                  <motion.svg
                    className="w-3.5 h-3.5"
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    animate={showMemberManager ? { rotate: 360 } : { rotate: 0 }}
                    transition={showMemberManager
                      ? { repeat: Infinity, duration: 2, ease: 'linear' }
                      : { duration: 0.3 }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </motion.svg>
                </motion.button>
              )}
            </div>
          </div>

          {/* Add Members panel — widget card */}
          <AnimatePresence>
            {showMemberManager && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-shrink-0 border-b border-zinc-800/60 overflow-hidden"
              >
                <div className="px-3 pt-3 pb-3 flex flex-col gap-2">
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">Add Members</p>
                  <div className="flex items-center gap-2 px-2 py-1.5 bg-zinc-800/40 border border-zinc-700/30 rounded-lg">
                    <svg className="w-3 h-3 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search to add..."
                      value={memberSearch}
                      onChange={e => setMemberSearch(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                    />
                  </div>
                  <div ref={addMembersRef} className="max-h-[90px] overflow-y-auto scrollbar-hide">
                    {!invitedUsers ? (
                      Array.from({ length: 2 }).map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.06 }}
                          className="flex items-center gap-2 px-2 py-2"
                        >
                          <div className="w-7 h-7 rounded-full bg-zinc-700/60 animate-pulse flex-shrink-0" />
                          <div className="flex-1 h-2.5 bg-zinc-700/50 rounded animate-pulse" />
                        </motion.div>
                      ))
                    ) : nonMembers.length === 0 ? (
                      <p className="text-[10px] text-zinc-700 py-3 text-center">No members to add</p>
                    ) : nonMembers.map((m, mi) => (
                      <div key={m.id}>
                        {mi > 0 && <div className="h-px bg-zinc-700/40 mx-1 my-1" />}
                        <button
                          onClick={() => handleAddMember(m.id)}
                          disabled={addingId === m.id}
                          className="w-full relative flex items-center gap-2 px-2 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/60 transition-all text-left disabled:opacity-60 group/row"
                        >
                          <span className="absolute left-0 inset-y-1.5 w-0.5 rounded-r bg-zinc-500/0 group-hover/row:bg-zinc-500/60 transition-colors" />
                          <GlobalUserAvatar userId={m.id} size="sm" />
                          <span className="text-xs text-zinc-300 flex-1 truncate">{m.name}</span>
                          {addingId === m.id ? (
                            <svg className="w-3.5 h-3.5 text-zinc-500 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5 text-zinc-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Members list — independent scroll area */}
          <div ref={membersListRef} className="flex-1 overflow-y-auto scrollbar-hide min-h-0 px-3 py-2">
            <AnimatePresence>
              {showMemberManager && (
                <motion.p
                  key="current-members-label"
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 8 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: 0.18 }}
                  className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider overflow-hidden"
                >
                  Current Members
                </motion.p>
              )}
            </AnimatePresence>
            {tasksLoading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2.5 bg-zinc-800/20">
                    <div className="w-8 h-8 rounded-full bg-zinc-700/60 animate-pulse flex-shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-2.5 bg-zinc-700/60 rounded animate-pulse w-1/2" />
                      <div className="h-2 bg-zinc-800/80 rounded animate-pulse w-1/3" />
                    </div>
                    <div className="flex-shrink-0 space-y-1.5 text-right">
                      <div className="h-2.5 bg-zinc-700/60 rounded animate-pulse w-20" />
                      <div className="h-2 bg-zinc-800/80 rounded animate-pulse w-12 ml-auto" />
                    </div>
                  </div>
                ))
              : filteredTeamMembers.length === 0
                ? (
                  <div className="text-center py-8 text-zinc-700 text-xs">
                    {memberWidgetSearch ? 'No members match' : 'No members'}
                  </div>
                )
                : filteredTeamMembers.map((memberId, mi) => {
                    const member = memberById[memberId];
                    const allMemberTasks = thisTeamTasks.filter(t => t.assignedTo.includes(memberId));
                    const activeTasks = allMemberTasks.filter(t => t.status !== 'done');
                    const nextTask = [...activeTasks].sort((a, b) =>
                      ((a.dueDate as any)?.seconds ?? Infinity) - ((b.dueDate as any)?.seconds ?? Infinity)
                    )[0] ?? null;
                    const isRep = team.teamRepresentative === memberId;
                    const isHovered = hoverInfo?.memberId === memberId;
                    return (
                      <div key={memberId}>
                        {mi > 0 && <div className="h-px bg-zinc-700/40 mx-1 my-1" />}
                      <div
                        className="relative flex items-center gap-2 px-2 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/60 transition-all cursor-default group/row"
                        onMouseEnter={e => setHoverInfo({ memberId, top: e.currentTarget.getBoundingClientRect().top })}
                        onMouseLeave={() => setHoverInfo(null)}
                      >
                        <span className="absolute left-0 inset-y-1.5 w-0.5 rounded-r bg-zinc-500/0 group-hover/row:bg-zinc-500/60 transition-colors" />
                        {/* Left: avatar + name + tags */}
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <GlobalUserAvatar userId={memberId} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-200 truncate">{member?.name ?? memberId}</p>
                            <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                              {isRep && (
                                <span className="text-[9px] px-1 py-px rounded bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">Rep</span>
                              )}
                              {member?.type && member.type !== '-' && member.type !== 'Member' && (
                                <span className="text-[9px] px-1 py-px rounded bg-zinc-700/50 border border-zinc-600/30 text-zinc-400">{member.type}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        {/* Right: task info OR remove button when gear active + hovered */}
                        <AnimatePresence mode="wait">
                          {showMemberManager && isHovered ? (
                            <motion.button
                              key="remove"
                              initial={{ opacity: 0, scale: 0.7 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.7 }}
                              transition={{ duration: 0.12 }}
                              onClick={e => { e.stopPropagation(); handleRemoveMember(memberId); }}
                              disabled={removingId === memberId}
                              className="flex-shrink-0 flex items-center justify-center text-zinc-500 hover:text-red-400 transition-colors disabled:opacity-40"
                            >
                              {removingId === memberId ? (
                                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                              ) : (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              )}
                            </motion.button>
                          ) : (
                            <motion.div
                              key="task"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              className="flex-shrink-0 text-right max-w-[42%]"
                            >
                              {nextTask ? (
                                <div className="px-1.5 py-1 bg-zinc-700/30 rounded-md text-right">
                                  <p className="text-[10px] text-zinc-400 truncate">{nextTask.title}</p>
                                  <p className="text-[9px] text-zinc-500 mt-0.5">Due {fmtDate(nextTask.dueDate as Timestamp)}</p>
                                </div>
                              ) : (
                                <p className="text-[10px] text-zinc-700">No tasks</p>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                      </div>
                    );
                  })
            }
          </div>
        </div>

        {/* Hover tooltip — fixed so it escapes sidebar overflow */}
        <AnimatePresence>
          {hoverInfo && !showMemberManager && (() => {
            const mId = hoverInfo.memberId;
            const m = memberById[mId];
            const mAllTasks = thisTeamTasks.filter(t => t.assignedTo.includes(mId));
            const mDone = mAllTasks.filter(t => t.status === 'done').length;
            const mNext = [...mAllTasks.filter(t => t.status !== 'done')].sort((a, b) =>
              ((a.dueDate as any)?.seconds ?? Infinity) - ((b.dueDate as any)?.seconds ?? Infinity)
            )[0] ?? null;
            const pct = mAllTasks.length > 0 ? Math.round(mDone / mAllTasks.length * 100) : 0;
            return (
              <motion.div
                key={mId}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.15 }}
                style={{ position: 'fixed', left: 'calc(22vw + 10px)', top: hoverInfo.top, zIndex: 9999 }}
                className="w-60 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-xl shadow-2xl shadow-black/60 p-4 pointer-events-none"
              >
                {/* Identity */}
                <div className="flex items-center gap-3 mb-3">
                  <GlobalUserAvatar userId={mId} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-100 truncate">{m?.name ?? mId}</p>
                    {m?.email && <p className="text-[10px] text-zinc-500 truncate">{m.email}</p>}
                  </div>
                </div>
                {/* Task completion */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-zinc-500">{mDone}/{mAllTasks.length} tasks completed</span>
                    <span className="text-[10px] text-zinc-500">{pct}%</span>
                  </div>
                  <div className="w-full bg-zinc-800 rounded-full h-1.5">
                    <motion.div
                      className="h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4 }}
                    />
                  </div>
                </div>
                {/* Next task */}
                {mNext ? (
                  <div className="bg-zinc-800/60 border border-zinc-700/40 rounded-lg px-3 py-2.5">
                    <p className="text-[9px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Next Due</p>
                    <p className="text-xs text-zinc-200 truncate">{mNext.title}</p>
                    <p className="text-[10px] text-zinc-500 mt-0.5">Due {fmtDate(mNext.dueDate as Timestamp)}</p>
                  </div>
                ) : (
                  <p className="text-[10px] text-zinc-600 text-center">No active tasks</p>
                )}
              </motion.div>
            );
          })()}
        </AnimatePresence>

      </div>

      {/* ── Main content ── */}
      <div className="w-[78vw] flex flex-col overflow-hidden">

        {/* ── Top bar: team info + actions ── */}
        <div className="flex-shrink-0 px-6 py-3 border-b border-zinc-800 flex items-center justify-between gap-4">
          {/* Left: team identity */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${teamColorCls}`}
              style={teamColorStyle}
            >
              {team.metadata?.iconName ? (
                <IconRenderer config={{ iconName: team.metadata.iconName as AvailableIconName, size: 18, color: 'white' }} />
              ) : (
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-zinc-100 leading-none truncate">{team.teamName}</h1>
              {team.teamDescription && (
                <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-xs">{team.teamDescription}</p>
              )}
            </div>
            {rep && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-800/50 border border-zinc-700/30 rounded-lg flex-shrink-0">
                <span className="text-[10px] text-zinc-600">Rep</span>
                <GlobalUserAvatar userId={team.teamRepresentative} size="xs" showTooltip={false} />
                <span className="text-xs text-zinc-300 font-medium">{rep.name}</span>
              </div>
            )}
          </div>

          {/* Right: global search + 3-dot menu */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Global search */}
            <div className="relative">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/60 border border-zinc-700/40 rounded-lg focus-within:border-zinc-600/60 transition-colors w-56">
                <svg className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search tasks, people..."
                  value={globalSearch}
                  onChange={e => { setGlobalSearch(e.target.value); setSelectedMemberId(null); setShowGlobalResults(true); }}
                  onFocus={() => setShowGlobalResults(true)}
                  onBlur={() => setTimeout(() => setShowGlobalResults(false), 150)}
                  className="flex-1 min-w-0 bg-transparent text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
                {globalSearch && (
                  <button onClick={() => { setGlobalSearch(''); setSelectedMemberId(null); }} className="text-zinc-600 hover:text-zinc-400">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              <AnimatePresence>
                {showGlobalResults && globalSearch && (globalSearchResults.tasks.length > 0 || globalSearchResults.members.length > 0) && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.13 }}
                    className="absolute right-0 top-full mt-2 w-72 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 z-50 overflow-hidden"
                  >
                    {globalSearchResults.tasks.length > 0 && (
                      <div className="p-2">
                        <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider px-2 mb-1">Tasks</p>
                        {globalSearchResults.tasks.map(t => (
                          <button key={t.id} onMouseDown={() => { onTaskSelect(t.id); setGlobalSearch(''); }}
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-800/60 text-left transition-colors"
                          >
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${PRIORITY_CONFIG[t.priority]?.dot}`} />
                            <span className="text-xs text-zinc-300 truncate flex-1">{t.title}</span>
                            <span className="text-[9px] text-zinc-600 flex-shrink-0">{STATUS_CONFIG[t.status]?.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.members.length > 0 && (
                      <div className="p-2 border-t border-zinc-800/60">
                        <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider px-2 mb-1">People</p>
                        {globalSearchResults.members.map(m => m && (
                          <button
                            key={m.id}
                            onMouseDown={() => {
                              setSelectedMemberId(m.id);
                              setGlobalSearch(m.name);
                              setShowGlobalResults(false);
                            }}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-800/60 transition-colors text-left ${
                              selectedMemberId === m.id ? 'bg-zinc-800/60' : ''
                            }`}
                          >
                            <GlobalUserAvatar userId={m.id} size="xs" showTooltip={false} />
                            <div className="min-w-0">
                              <p className="text-xs text-zinc-300 truncate">{m.name}</p>
                              <p className="text-[9px] text-zinc-600 truncate">{m.email}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3-dot menu */}
            {!readOnly && (
              <div className="relative">
                <button
                  onClick={() => setShowDotsMenu(v => !v)}
                  className={`p-1.5 rounded-lg border transition-colors ${showDotsMenu ? 'bg-zinc-700/60 border-zinc-600/50 text-zinc-200' : 'bg-zinc-800/60 border-zinc-700/40 text-zinc-500 hover:text-zinc-300 hover:border-zinc-600/50'}`}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
                  </svg>
                </button>
                <AnimatePresence>
                  {showDotsMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowDotsMenu(false)} />
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                        transition={{ duration: 0.13 }}
                        className="absolute right-0 top-full mt-2 w-52 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 z-50 overflow-hidden py-1"
                      >
                        {[
                          { label: 'New Task',       icon: 'M12 4v16m8-8H4',                                                                                                                                                                                                                                                                                                                                                                                    action: () => { setShowDotsMenu(false); setShowCreate(true); } },
                          { label: 'Edit Team',      icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',                                                                                                                                                                                                                                                                           action: () => { setShowDotsMenu(false); setShowEditModal(true); } },
                          { label: 'Manage Members', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z', action: () => { setShowDotsMenu(false); setShowManageModal(true); } },
                        ].map(item => (
                          <button key={item.label} onClick={item.action}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800/60 hover:text-zinc-100 transition-colors text-left"
                          >
                            <svg className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                            </svg>
                            {item.label}
                          </button>
                        ))}
                        <div className="h-px bg-zinc-800 mx-2 my-1" />
                        <button
                          onClick={() => { setShowDotsMenu(false); setDeleteConfirmName(''); setShowDeleteModal(true); }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors text-left"
                        >
                          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Delete Team
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>


        {/* ── Tab bar (segmented, animated pill) + analytics date range ── */}
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-5 pt-3 pb-0">
          <div className="inline-flex items-center gap-0.5 bg-zinc-800/60 border border-zinc-700/40 rounded-lg p-0.5">
            {(['tasks', 'analytics'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`relative px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === tab ? 'text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {activeTab === tab && (
                  <motion.span
                    layoutId="teamTabPill"
                    className="absolute inset-0 bg-zinc-700 rounded-md"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
                <span className="relative z-10">{tab === 'tasks' ? 'Tasks' : 'Analytics'}</span>
              </button>
            ))}
          </div>

          <AnimatePresence>
            {activeTab === 'analytics' && (
              <motion.div
                initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.15 }}
              >
                <RangeControl
                  active={rangePreset} onSelect={setRangePreset}
                  customStart={rangeStart} customEnd={rangeEnd}
                  onCustomStart={setRangeStart} onCustomEnd={setRangeEnd}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Tab content (animated switch) ── */}
        <AnimatePresence mode="wait">
        {activeTab === 'analytics' && (
          <motion.div
            key="analytics"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {focusMember && (
              <div className="flex-shrink-0 flex items-center gap-2 px-5 pt-3">
                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-800/60 border border-zinc-700/40 rounded-lg text-xs text-zinc-300">
                  <GlobalUserAvatar userId={focusMember.id} size="xs" showTooltip={false} />
                  Analytics for {focusMember.name}
                  <button
                    onClick={() => { setGlobalSearch(''); setSelectedMemberId(null); }}
                    className="ml-1 text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              </div>
            )}
            <TeamAnalytics
              team={team}
              tasks={focusMember ? thisTeamTasks.filter(t => t.assignedTo.includes(focusMember.id)) : thisTeamTasks}
              memberById={memberById}
              loading={tasksLoading}
              focusMemberId={focusMember?.id ?? null}
              preset={rangePreset}
              customStart={rangeStart}
              customEnd={rangeEnd}
            />
          </motion.div>
        )}

        {/* ── Table + Pagination ── */}
        {activeTab === 'tasks' && (
        <motion.div
          key="tasks"
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="flex-1 min-h-0 overflow-hidden p-5"
        >
        <div className="h-full bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden flex flex-col">

          {/* ── Header row (click to sort) ── */}
          <div className="flex-shrink-0 bg-zinc-900/95 backdrop-blur-sm border-b border-zinc-700/30">
            <div className="grid grid-cols-[48px_1fr_1.4fr_130px_100px_110px_100px] px-4 py-2.5">
              {([
                { label: '#' },
                { label: 'Task Name', key: 'alpha' },
                { label: 'Description' },
                { label: 'Assigned' },
                { label: 'Priority', key: 'priority' },
                { label: 'Stage', key: 'status' },
                { label: 'Due Date', key: 'dueDate' },
              ] as { label: string; key?: 'dueDate' | 'priority' | 'alpha' | 'status' }[]).map(h =>
                h.key ? (
                  <button
                    key={h.label}
                    onClick={() => handleHeaderSort(h.key!)}
                    className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wider transition-colors text-left ${
                      tableSort === h.key ? 'text-zinc-300' : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {h.label}
                    <svg
                      className={`w-3 h-3 transition-all ${
                        tableSort === h.key ? 'opacity-100' : 'opacity-0'
                      } ${sortDir === 'desc' && tableSort === h.key ? 'rotate-180' : ''}`}
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                ) : (
                  <div key={h.label} className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    {h.label}
                  </div>
                )
              )}
            </div>
          </div>

          {/* ── Scrollable rows ── */}
          <div ref={tableBodyRef} className="flex-1 min-h-0 overflow-y-auto scrollbar-hide">

          {/* ── Skeleton rows ── */}
          <AnimatePresence>
            {tasksLoading && (
              <motion.div
                key="skeleton"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="grid grid-cols-[48px_1fr_1.4fr_130px_100px_110px_100px] px-4 py-3.5 border-b border-zinc-800/40">
                    <div className="h-3 w-5 bg-zinc-800 rounded animate-pulse self-center" />
                    <div className="flex items-center gap-2 pr-4">
                      <div className="w-2 h-2 rounded-full bg-zinc-800 animate-pulse flex-shrink-0" />
                      <div className="h-3 bg-zinc-800 rounded animate-pulse flex-1" />
                    </div>
                    <div className="h-3 bg-zinc-800/60 rounded animate-pulse self-center pr-4" />
                    <div className="flex -space-x-1 items-center">
                      {[0, 1, 2].map(j => (
                        <div key={j} className="w-6 h-6 rounded-full bg-zinc-800 animate-pulse ring-1 ring-zinc-900" />
                      ))}
                    </div>
                    <div className="h-5 w-14 rounded bg-zinc-800 animate-pulse self-center" />
                    <div className="h-5 w-20 rounded-full bg-zinc-800 animate-pulse self-center" />
                    <div className="h-3 w-12 bg-zinc-800 rounded animate-pulse self-center" />
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Data rows ── */}
          {!tasksLoading && tableRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((task, rowIdx) => {
            const absIdx = (currentPage - 1) * PAGE_SIZE + rowIdx;
            const pCfg   = PRIORITY_CONFIG[task.priority];
            const sCfg   = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.todo;
            return (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: rowIdx * 0.025, ease: 'easeOut' }}
                onClick={() => onTaskSelect(task.id)}
                className="grid grid-cols-[48px_1fr_1.4fr_130px_100px_110px_100px] px-4 py-3.5 border-b border-zinc-800/40 hover:bg-zinc-800/30 transition-colors cursor-pointer group items-center"
              >
                {/* # */}
                <div className="text-xs text-zinc-600 tabular-nums font-medium">
                  {absIdx + 1}
                </div>

                {/* Task Name */}
                <div className="pr-4 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${pCfg.dot}`} />
                    <span className="text-sm font-medium text-zinc-100 truncate">{task.title}</span>
                  </div>
                </div>

                {/* Description */}
                <div className="pr-4 min-w-0">
                  <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                    {task.description || <span className="text-zinc-700">—</span>}
                  </p>
                </div>

                {/* Assigned */}
                <div>
                  {task.assignedToTeam ? (
                    <span className="text-xs text-zinc-500 italic">Whole team</span>
                  ) : task.assignedTo.length > 0 ? (
                    <div className="flex items-center -space-x-1.5">
                      {task.assignedTo.slice(0, 4).map(id => (
                        <GlobalUserAvatar key={id} userId={id} size="sm" showTooltip className="ring-1 ring-zinc-900" />
                      ))}
                      {task.assignedTo.length > 4 && (
                        <div className="w-6 h-6 rounded-full bg-zinc-700 flex items-center justify-center text-[8px] text-zinc-300 font-medium ring-1 ring-zinc-900">
                          +{task.assignedTo.length - 4}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-zinc-700">Unassigned</span>
                  )}
                </div>

                {/* Priority */}
                <div>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${pCfg.badge}`}>
                    {pCfg.label}
                  </span>
                </div>

                {/* Stage */}
                <div>
                  <span className={`inline-flex items-center text-[10px] px-2.5 py-1 rounded-full border font-medium whitespace-nowrap ${sCfg.cls}`}>
                    {sCfg.label}
                  </span>
                </div>

                {/* Due Date */}
                <div className="text-xs text-zinc-500 whitespace-nowrap font-medium">
                  {fmtDate(task.dueDate)}
                </div>
              </motion.div>
            );
          })}

          {/* ── Empty state ── */}
          {!tasksLoading && tableRows.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-20 gap-3"
            >
              <svg className="w-9 h-9 text-zinc-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              <p className="text-xs text-zinc-700">
                {globalSearch.trim() ? 'No tasks match your search' : 'No tasks for this team yet'}
              </p>
            </motion.div>
          )}

          </div>{/* /scrollable rows */}

        {/* ── Pagination (part of the table, only when more than one page) ── */}
        {!tasksLoading && tableRows.length > PAGE_SIZE && (() => {
          const totalPages = Math.ceil(tableRows.length / PAGE_SIZE);
          const from = (currentPage - 1) * PAGE_SIZE + 1;
          const to   = Math.min(currentPage * PAGE_SIZE, tableRows.length);

          // Build page number list with ellipsis
          const pages: (number | '…')[] = [];
          if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
          } else {
            pages.push(1);
            if (currentPage > 3) pages.push('…');
            for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++)
              pages.push(i);
            if (currentPage < totalPages - 2) pages.push('…');
            pages.push(totalPages);
          }

          return (
            <div className="flex-shrink-0 flex items-center justify-between px-6 py-2.5 border-t border-zinc-700/30 bg-zinc-900/30">
              <span className="text-xs text-zinc-600 tabular-nums">
                {from}–{to} of {tableRows.length} tasks
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                {pages.map((p, i) =>
                  p === '…' ? (
                    <span key={`ellipsis-${i}`} className="w-7 h-7 flex items-center justify-center text-xs text-zinc-700">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                        currentPage === p
                          ? 'bg-zinc-700 text-zinc-100 border border-zinc-600'
                          : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60'
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })()}

        </div>{/* /card */}
        </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* ── Task Detail Modal (same as task allocation section) ── */}
      <TeamTaskDetailModal
        task={activeTask}
        isOpen={!!activeTask}
        onClose={() => onTaskSelect(null)}
      />

      {/* Create Task Modal */}
      <CreateTeamTaskModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        defaultTeamId={teamId}
      />

      {/* Edit Team modal */}
      <EditTeamModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        team={team}
      />

      {/* Manage Members modal */}
      {createPortal(
        <AnimatePresence>
          {showManageModal && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center"
            >
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowManageModal(false)} />
              <motion.div
                initial={{ scale: 0.95, y: 16 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 16 }}
                transition={{ duration: 0.18 }}
                className="relative z-10 w-[480px] max-h-[70vh] bg-zinc-900 border border-zinc-700/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              >
              <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
                <h2 className="text-sm font-semibold text-zinc-100">Manage Members</h2>
                <button onClick={() => setShowManageModal(false)} className="text-zinc-500 hover:text-zinc-300 transition-colors">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-4">
                {/* Current members */}
                <div>
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">Current Members ({team.teamMembers?.length ?? 0})</p>
                  <div className="space-y-1">
                    {(team.teamMembers ?? []).map(id => {
                      const m = memberById[id];
                      const isRep = team.teamRepresentative === id;
                      return (
                        <div key={id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/50 transition-colors group">
                          <GlobalUserAvatar userId={id} size="sm" showTooltip={false} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-zinc-200 font-medium truncate">{m?.name ?? id}</p>
                            <p className="text-[10px] text-zinc-600 truncate">{m?.email ?? ''}</p>
                          </div>
                          {isRep && <span className="text-[9px] px-1.5 py-px rounded bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 flex-shrink-0">Rep</span>}
                          {!isRep && (
                            <button
                              onClick={() => handleRemoveMember(id)}
                              disabled={removingId === id}
                              className="opacity-0 group-hover:opacity-100 flex items-center justify-center w-6 h-6 rounded-md text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-40"
                            >
                              {removingId === id
                                ? <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
                                : <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
                              }
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Add members */}
                <div>
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">Add Members</p>
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={memberSearch}
                    onChange={e => setMemberSearch(e.target.value)}
                    className="w-full bg-zinc-800/60 border border-zinc-700/40 rounded-lg px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-500/60 mb-2"
                  />
                  <div className="space-y-1 max-h-40 overflow-y-auto scrollbar-hide">
                    {nonMembers.length === 0
                      ? <p className="text-[10px] text-zinc-700 text-center py-3">{memberSearch ? 'No match' : 'Everyone is already a member'}</p>
                      : nonMembers.map(m => (
                        <button key={m.id} onClick={() => handleAddMember(m.id)} disabled={addingId === m.id}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/60 transition-colors text-left disabled:opacity-60"
                        >
                          <GlobalUserAvatar userId={m.id} size="sm" showTooltip={false} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-zinc-300 truncate">{m.name}</p>
                            <p className="text-[10px] text-zinc-600 truncate">{m.type}</p>
                          </div>
                          {addingId === m.id
                            ? <svg className="w-3.5 h-3.5 text-zinc-500 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
                            : <svg className="w-3.5 h-3.5 text-zinc-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
                          }
                        </button>
                      ))
                    }
                  </div>
                </div>
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Delete Team confirmation */}
      {createPortal(
        <AnimatePresence>
          {showDeleteModal && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center"
            >
              <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => !isDeleting && setShowDeleteModal(false)} />
              <motion.div
                initial={{ scale: 0.95, y: 16 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 16 }}
                transition={{ duration: 0.18 }}
                className="relative z-10 w-[420px] bg-zinc-900 border border-zinc-700/50 rounded-2xl shadow-2xl p-6"
              >
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-100">Delete Team</h2>
                    <p className="text-xs text-zinc-500 mt-0.5">This will permanently delete <span className="text-zinc-300 font-medium">{team.teamName}</span>, its board, and all tasks. This cannot be undone.</p>
                  </div>
                </div>
                <p className="text-xs text-zinc-500 mb-2">Type <span className="text-zinc-300 font-mono">{team.teamName}</span> to confirm</p>
                <input
                  autoFocus
                  type="text"
                  value={deleteConfirmName}
                  onChange={e => setDeleteConfirmName(e.target.value)}
                  placeholder={team.teamName}
                  className="w-full bg-zinc-800/60 border border-zinc-700/40 rounded-lg px-3 py-2 text-sm text-zinc-200 placeholder-zinc-700 focus:outline-none focus:border-red-500/50 mb-4"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setShowDeleteModal(false)}
                    disabled={isDeleting}
                    className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-800/60 border border-zinc-700/40 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <motion.button
                    onClick={handleDeleteTeam}
                    disabled={deleteConfirmName !== team.teamName || isDeleting}
                    whileTap={{ scale: 0.97 }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {isDeleting && <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>}
                    Delete Team
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
