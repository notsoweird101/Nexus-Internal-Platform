'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo, DragEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pencil, ArrowUpDown, Archive, Trash2, GripVertical } from 'lucide-react';
import { useTeamsStore } from '@/app/Teams/_stores/teams-store';
import { CreateTeamModal } from '../Teams/_components/CreateTeamModal';
import { EditTeamModal } from '../Teams/_components/EditTeamModal';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import { useGlobalUserData } from '../hooks/useGlobalUserData';
import { Team } from '../Teams/_types/team.types';
import { IconRenderer } from '../forumshift1/_components/IconRenderer';
import { AvailableIconName } from '../forumshift1/_types/forums';
import Portal from '../forumshift1/_components/Portal';

const PAGE_SIZE = 7;

// ── Constants ─────────────────────────────────────────────────────────────────

const TEAM_COLORS = [
  'bg-purple-600', 'bg-orange-500', 'bg-blue-600', 'bg-teal-600',
  'bg-yellow-500', 'bg-green-600', 'bg-red-600', 'bg-pink-600',
  'bg-indigo-600', 'bg-cyan-600',
];

const AVATAR_COLORS = [
  'bg-blue-600', 'bg-purple-600', 'bg-green-600', 'bg-orange-500',
  'bg-pink-600', 'bg-teal-600', 'bg-red-600', 'bg-yellow-600',
];


const ADMIN_TYPES = ['ADMIN', 'General Agents'];

// ── Utilities ─────────────────────────────────────────────────────────────────

function getInitials(name: string) {
  if (!name || name === '-') return '?';
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function getAvatarColor(name: string) {
  return AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
}

function isAdminType(type: string) {
  return ADMIN_TYPES.some((t) => t.toLowerCase() === type?.toLowerCase());
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface Member {
  id: string;
  name: string;
  type: string;
  email: string;
  profileImage?: string;
}

// ── Avatar ────────────────────────────────────────────────────────────────────

function Avatar({ member, sm }: { member: Member; sm?: boolean }) {
  const sz = sm ? 'w-7 h-7 text-[10px]' : 'w-8 h-8 text-xs';
  if (member.profileImage) {
    return (
      <img
        src={member.profileImage}
        alt={member.name}
        className={`${sz} rounded-full object-cover flex-shrink-0`}
      />
    );
  }
  return (
    <div className={`${sz} rounded-full ${getAvatarColor(member.name)} flex items-center justify-center flex-shrink-0 font-semibold text-white`}>
      {getInitials(member.name)}
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function ColumnSkeleton({ index }: { index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.3 }}
      className="flex-shrink-0 w-64 rounded-xl border border-zinc-700/30 bg-zinc-900/50 flex flex-col overflow-hidden"
    >
      <div className="p-3 border-b border-zinc-700/20">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-lg bg-zinc-700/60 animate-pulse" />
          <div className="h-3.5 bg-zinc-700/60 rounded animate-pulse flex-1" />
        </div>
        <div className="h-2.5 bg-zinc-800/80 rounded animate-pulse w-3/4" />
      </div>
      <div className="p-2 space-y-1.5 flex-1">
        {[...Array(3)].map((_, j) => (
          <div key={j} className="flex items-center gap-2 px-1.5 py-1.5">
            <div className="w-7 h-7 rounded-full bg-zinc-700/50 animate-pulse flex-shrink-0" />
            <div className="flex-1 space-y-1">
              <div className="h-2.5 bg-zinc-700/50 rounded animate-pulse w-3/4" />
              <div className="h-2 bg-zinc-800/60 rounded animate-pulse w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function SidebarSkeleton() {
  return (
    <div className="w-72 flex-shrink-0 bg-zinc-900/50 border border-zinc-700/40 rounded-xl flex flex-col overflow-hidden h-full">
      <div className="p-4 border-b border-zinc-700/30 flex-shrink-0">
        <div className="h-4 bg-zinc-700/60 rounded animate-pulse w-1/2 mb-2" />
        <div className="h-2.5 bg-zinc-800/60 rounded animate-pulse w-3/4 mb-3" />
        <div className="h-8 bg-zinc-800/50 rounded-lg animate-pulse" />
      </div>
      <div className="flex-1 p-2 space-y-1">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="flex items-center gap-2.5 px-2 py-2">
            <div className="w-3 h-3 rounded bg-zinc-800/60 animate-pulse flex-shrink-0" />
            <div className="w-7 h-7 rounded-full bg-zinc-700/50 animate-pulse flex-shrink-0" />
            <div className="flex-1 space-y-1">
              <div className="h-2.5 bg-zinc-700/50 rounded animate-pulse w-3/4" />
              <div className="h-2 bg-zinc-800/60 rounded animate-pulse w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Team Column ───────────────────────────────────────────────────────────────

interface TeamColumnProps {
  team: Team;
  members: Member[];
  colorIdx: number;
  totalUsers: number;
  isDragOver: boolean;
  motionIndex: number;
  onDragOver?: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave?: (e: DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: DragEvent<HTMLDivElement>) => void;
  onEdit?: (team: Team) => void;
  onRemove?: (teamId: string, memberId: string) => void;
  onArchive?: (teamId: string) => void;
  onDelete?: (teamId: string) => void;
  onTeamDragStart?: (e: DragEvent<HTMLDivElement>, teamId: string) => void;
  onTeamDragEnd?: () => void;
  onMemberDragStart?: (e: DragEvent<HTMLDivElement>, memberId: string, sourceTeamId: string) => void;
}

const TeamColumn = React.memo(function TeamColumn({
  team, members, colorIdx, totalUsers, isDragOver, motionIndex,
  onDragOver, onDragLeave, onDrop, onEdit, onRemove, onArchive, onDelete,
  onTeamDragStart, onTeamDragEnd, onMemberDragStart,
}: TeamColumnProps) {
  const fallbackColor = TEAM_COLORS[colorIdx % TEAM_COLORS.length];
  const hasCustomColor = !!team.metadata?.color;
  const hasCustomIcon = !!team.metadata?.iconName;
  const count = team.teamMembers?.length ?? 0;
  const pct = totalUsers > 0 ? Math.round((count / totalUsers) * 100) : 0;

  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [sortedAlpha, setSortedAlpha] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  const displayedMembers = useMemo(
    () => sortedAlpha ? [...members].sort((a, b) => a.name.localeCompare(b.name)) : members,
    [members, sortedAlpha]
  );

  const openMenu = () => {
    if (menuBtnRef.current) {
      const r = menuBtnRef.current.getBoundingClientRect();
      // Clamp so menu doesn't overflow right edge of viewport
      const left = Math.min(r.left, window.innerWidth - 200);
      setMenuPos({ top: r.bottom + 4, left });
    }
    setShowMenu(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: motionIndex * 0.06, duration: 0.3, ease: 'easeOut' }}
      className={`relative flex-shrink-0 w-64 flex flex-col rounded-xl border transition-colors duration-150 ${
        isDragOver
          ? 'border-zinc-400/60 bg-zinc-800/70 ring-1 ring-zinc-400/30'
          : 'border-zinc-700/40 bg-zinc-900/60'
      }`}
      style={{ height: '100%' }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onTeamDragEnd}
    >
      {/* Drag-over dashed overlay */}
      <AnimatePresence>
        {isDragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className="absolute inset-0 rounded-xl border-2 border-dashed border-zinc-400/50 pointer-events-none z-10"
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="p-3 border-b border-zinc-700/30 flex-shrink-0">
        <div className="flex items-center gap-2 mb-1">
          {onTeamDragStart && (
            <div
              draggable
              onDragStart={(e) => onTeamDragStart(e as unknown as DragEvent<HTMLDivElement>, team.id)}
              className="cursor-grab active:cursor-grabbing text-zinc-700 hover:text-zinc-500 transition-colors flex-shrink-0 -ml-0.5"
              title="Drag to reorder"
            >
              <GripVertical size={13} />
            </div>
          )}
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${hasCustomColor ? '' : fallbackColor}`}
            style={hasCustomColor ? { backgroundColor: team.metadata!.color } : undefined}
          >
            {hasCustomIcon ? (
              <IconRenderer config={{ iconName: team.metadata!.iconName as AvailableIconName, size: 14, color: 'white' }} />
            ) : (
              <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            )}
          </div>
          <h3 className="font-semibold text-zinc-100 text-sm truncate flex-1">{team.teamName}</h3>
          {onEdit && (
            <button
              ref={menuBtnRef}
              onClick={openMenu}
              className="p-0.5 text-zinc-500 hover:text-zinc-300 rounded transition-colors flex-shrink-0"
              title="Team options"
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </button>
          )}

          {/* Context menu */}
          <AnimatePresence>
            {showMenu && (
              <Portal>
                <div className="fixed inset-0 z-[9998]" onClick={() => setShowMenu(false)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -8 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, zIndex: 9999 }}
                  className="w-48 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/60 rounded-xl shadow-2xl shadow-black/40 p-1"
                >
                  <motion.button
                    whileHover={{ x: 2, backgroundColor: 'rgba(63,63,70,0.5)' }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => { setShowMenu(false); onEdit(team); }}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg flex items-center gap-3 transition-colors"
                  >
                    <Pencil size={14} className="text-zinc-400 flex-shrink-0" />
                    <span className="font-medium">Edit Team</span>
                  </motion.button>

                  <motion.button
                    whileHover={{ x: 2, backgroundColor: 'rgba(63,63,70,0.5)' }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => { setSortedAlpha(p => !p); setShowMenu(false); }}
                    className="w-full text-left px-2 py-2.5 text-xs text-zinc-300 hover:text-zinc-100 rounded-lg flex items-center gap-3 transition-colors"
                  >
                    <ArrowUpDown size={14} className="text-zinc-400 flex-shrink-0" />
                    <span className="font-medium">{sortedAlpha ? 'Unsort People' : 'Sort People'}</span>
                  </motion.button>

                  <div className="border-t border-zinc-700/50 my-1" />

                  {onArchive && (
                    <motion.button
                      whileHover={{ x: 2, backgroundColor: 'rgba(63,63,70,0.5)' }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { setShowMenu(false); onArchive(team.id); }}
                      className="w-full text-left px-2 py-2.5 text-xs text-orange-400 hover:text-orange-300 rounded-lg flex items-center gap-3 transition-colors"
                    >
                      <Archive size={14} className="text-orange-400 flex-shrink-0" />
                      <span className="font-medium">Archive Team</span>
                    </motion.button>
                  )}

                  {onDelete && (
                    <motion.button
                      whileHover={{ x: 2, backgroundColor: 'rgba(63,63,70,0.5)' }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { setShowMenu(false); onDelete(team.id); }}
                      className="w-full text-left px-2 py-2.5 text-xs text-red-400 hover:text-red-300 rounded-lg flex items-center gap-3 transition-colors"
                    >
                      <Trash2 size={14} className="text-red-400 flex-shrink-0" />
                      <span className="font-medium">Delete Team</span>
                    </motion.button>
                  )}
                </motion.div>
              </Portal>
            )}
          </AnimatePresence>
        </div>
        <p className="text-zinc-500 text-[11px]">{count} members · {pct}% of workforce</p>
      </div>

      {/* Member list — inner scroll */}
      <div
        className="flex-1 overflow-y-auto p-2 min-h-0"
        style={{ scrollbarWidth: 'none' }}
        onWheel={(e) => e.stopPropagation()}
      >
          {displayedMembers.map((m, mi) => {
            const isRep = team.teamRepresentative === m.id;
            const showBadge = isRep || isAdminType(m.type);
            const badgeLabel = isRep ? 'REP' : 'ADMIN';
            return (
              <React.Fragment key={m.id}>
                {mi > 0 && <div className="h-px bg-zinc-700/40 mx-1 my-1" />}
                <div
                  draggable={!!onMemberDragStart}
                  onDragStart={onMemberDragStart ? (e) => {
                    e.stopPropagation();
                    onMemberDragStart(e as unknown as DragEvent<HTMLDivElement>, m.id, team.id);
                  } : undefined}
                  className="relative flex items-center gap-2 px-2 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/60 group/row transition-all"
                >
                  <span className="absolute left-0 inset-y-1.5 w-0.5 rounded-r bg-zinc-500/0 group-hover/row:bg-zinc-500/60 transition-colors" />
                  <Avatar member={m} sm />
                  <div className="flex-1 min-w-0">
                    <p className="text-zinc-200 text-xs font-medium truncate leading-tight">{m.name}</p>
                    <p className="text-zinc-500 text-[10px] truncate leading-tight">{m.type}</p>
                  </div>
                  {showBadge && (
                    <span className="text-[9px] font-bold text-zinc-300 bg-zinc-700/60 border border-zinc-600/40 rounded px-1 py-0.5 flex-shrink-0">
                      {badgeLabel}
                    </span>
                  )}
                  {onRemove && (
                    <button
                      onClick={() => onRemove(team.id, m.id)}
                      className="opacity-0 group-hover/row:opacity-100 text-zinc-600 hover:text-red-400 transition-all flex-shrink-0"
                      title="Remove from team"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </React.Fragment>
            );
          })}

        {count === 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center text-zinc-600 text-[11px] py-6"
          >
            {onDrop ? 'Drop members here' : 'No members yet'}
          </motion.p>
        )}
      </div>

    </motion.div>
  );
});

// ── Members Sidebar ───────────────────────────────────────────────────────────

function MembersSidebar({
  members,
  onDragStart,
}: {
  members: Member[];
  onDragStart: (e: DragEvent<HTMLDivElement>, id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const SHOW = 15;

  const filtered = useMemo(
    () =>
      search.trim()
        ? members.filter(
            (m) =>
              m.name.toLowerCase().includes(search.toLowerCase()) ||
              m.type.toLowerCase().includes(search.toLowerCase())
          )
        : members,
    [members, search]
  );

  const displayed = showAll ? filtered : filtered.slice(0, SHOW);
  const remaining = filtered.length - SHOW;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-72 flex-shrink-0 bg-zinc-900/50 border border-zinc-700/40 rounded-xl flex flex-col overflow-hidden h-full"
    >
      {/* Header */}
      <div className="p-4 border-b border-zinc-700/30 flex-shrink-0">
        <h3 className="text-zinc-100 font-semibold text-sm">All Members ({members.length})</h3>
        <p className="text-zinc-500 text-[11px] mt-0.5">Drag and drop members to teams</p>
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search members..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShowAll(false); }}
              className="w-full pl-7 pr-3 py-1.5 bg-zinc-800/50 border border-zinc-600/30 rounded-lg text-[11px] text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-400/50"
            />
          </div>
          <button
            className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 rounded-lg transition-colors flex-shrink-0"
            title="Filter"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Member list */}
      <div
        className="flex-1 overflow-y-auto p-2 min-h-0"
        style={{ scrollbarWidth: 'none' }}
      >
          {displayed.map((m, i) => (
            <React.Fragment key={m.id}>
              {i > 0 && <div className="h-px bg-zinc-700/40 mx-1 my-1" />}
              <div
                draggable
                onDragStart={(e) => onDragStart(e as unknown as DragEvent<HTMLDivElement>, m.id)}
                className="relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-zinc-800/30 hover:bg-zinc-800/60 cursor-grab active:cursor-grabbing group transition-all select-none"
              >
                <span className="absolute left-0 inset-y-1.5 w-0.5 rounded-r bg-zinc-500/0 group-hover:bg-zinc-500/60 transition-colors" />
                {/* Drag handle */}
                <svg className="w-3 h-3 text-zinc-700 group-hover:text-zinc-500 transition-colors flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
                  <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                  <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
                </svg>

                <Avatar member={m} sm />

                <div className="flex-1 min-w-0">
                  <p className="text-zinc-200 text-xs font-medium truncate leading-tight">{m.name}</p>
                  <p className="text-zinc-500 text-[10px] truncate leading-tight">{m.type}</p>
                </div>
              </div>
            </React.Fragment>
          ))}

        {!showAll && remaining > 0 && (
          <button
            onClick={() => setShowAll(true)}
            className="w-full text-center text-[11px] text-zinc-500 hover:text-zinc-300 py-2 transition-colors"
          >
            +{remaining} more members
          </button>
        )}

        {filtered.length === 0 && (
          <p className="text-center text-zinc-600 text-xs py-6">No members found</p>
        )}
      </div>
    </motion.div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

interface TeamsSectionProps {
  readOnly?: boolean;
  containerHeight?: string;
}

export default function TeamsSection({ readOnly = false, containerHeight }: TeamsSectionProps) {
  const { session } = useServerSession();
  const currentUserId = session?.userId ?? null;

  const teams = useTeamsStore((s) => s.teams);
  const loading = useTeamsStore((s) => s.loading);
  const subscribeToTeams = useTeamsStore((s) => s.subscribeToTeams);
  const unsubscribeFromTeams = useTeamsStore((s) => s.unsubscribeFromTeams);
  const addTeamMember = useTeamsStore((s) => s.addTeamMember);
  const removeTeamMember = useTeamsStore((s) => s.removeTeamMember);
  const updateTeam = useTeamsStore((s) => s.updateTeam);
  const deleteTeam = useTeamsStore((s) => s.deleteTeam);
  const updateTeamPositions = useTeamsStore((s) => s.updateTeamPositions);

  const { invitedUsers } = useGlobalUserData();

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [teamDrag, setTeamDrag] = useState<{ id: string | null; overIndex: number | null }>({ id: null, overIndex: null });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (readOnly && currentUserId === null) return;
    subscribeToTeams(readOnly && currentUserId ? { representativeId: currentUserId } : {});
    return () => unsubscribeFromTeams();
  }, [readOnly, currentUserId]);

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

  const getTeamMembers = useCallback(
    (team: Team): Member[] =>
      (team.teamMembers ?? [])
        .map((id) => allMembers.find((m) => m.id === id))
        .filter(Boolean) as Member[],
    [allMembers]
  );

  const filtered = useMemo(() => {
    const base = search.trim()
      ? teams.filter(t => t.teamName?.toLowerCase().includes(search.toLowerCase()))
      : teams;
    return [...base].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
  }, [teams, search]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [search]);

  const displayedTeams = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);

  // ── Drag-and-drop ──────────────────────────────────────────────────────────

  // Sidebar member drag (source: sidebar)
  const handleDragStart = (e: DragEvent<HTMLDivElement>, memberId: string) => {
    e.dataTransfer.setData('text/plain', memberId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Inter-team member drag (source: team column card)
  const handleMemberDragStart = (e: DragEvent<HTMLDivElement>, memberId: string, sourceTeamId: string) => {
    e.dataTransfer.setData('text/plain', memberId);
    e.dataTransfer.setData('application/x-source-team', sourceTeamId);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, teamId: string) => {
    if (e.dataTransfer.types.includes('application/x-team-id')) return; // team reorder — ignore
    e.preventDefault();
    e.stopPropagation();
    // inter-team = move, sidebar = copy
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/x-source-team') ? 'move' : 'copy';
    if (dragOver !== teamId) setDragOver(teamId);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setDragOver(null);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>, teamId: string) => {
    if (e.dataTransfer.types.includes('application/x-team-id')) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOver(null);

    const memberId = e.dataTransfer.getData('text/plain');
    if (!memberId) return;

    const sourceTeamId = e.dataTransfer.getData('application/x-source-team') || null;
    const targetTeam = teams.find(t => t.id === teamId);
    if (!targetTeam) return;
    if ((targetTeam.teamMembers ?? []).includes(memberId)) return;

    setAdding(teamId);
    try {
      const ops: Promise<void>[] = [addTeamMember(teamId, memberId)];
      if (sourceTeamId && sourceTeamId !== teamId) {
        ops.push(removeTeamMember(sourceTeamId, memberId));
        const src = teams.find(t => t.id === sourceTeamId);
        if (src?.teamRepresentative === memberId) {
          ops.push(updateTeam(sourceTeamId, { teamRepresentative: '' }));
        }
      }
      await Promise.all(ops);
    } catch (err) {
      console.error('Failed to transfer member:', err);
    } finally {
      setAdding(null);
    }
  };

  // ── Team column reorder drag ───────────────────────────────────────────────

  const handleTeamDragStart = (e: DragEvent<HTMLDivElement>, teamId: string) => {
    e.dataTransfer.setData('application/x-team-id', teamId);
    e.dataTransfer.effectAllowed = 'move';
    setTeamDrag({ id: teamId, overIndex: null });
  };

  const handleTeamDragEnd = () => setTeamDrag({ id: null, overIndex: null });

  const handleColumnsDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('application/x-team-id')) return;
    e.preventDefault();
    const container = e.currentTarget;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left + container.scrollLeft;
    const cols = Array.from(container.querySelectorAll('[data-column]')) as HTMLElement[];
    let overIndex = cols.length;
    for (let i = 0; i < cols.length; i++) {
      const colRect = cols[i].getBoundingClientRect();
      const colCenter = colRect.left + colRect.width / 2 - rect.left + container.scrollLeft;
      if (x < colCenter) { overIndex = i; break; }
    }
    setTeamDrag(prev => ({ ...prev, overIndex }));
  };

  const handleColumnsDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const teamId = e.dataTransfer.getData('application/x-team-id');
    if (!teamId) return;
    e.preventDefault();
    const { overIndex } = teamDrag;
    setTeamDrag({ id: null, overIndex: null });
    if (overIndex === null) return;

    const sourceIndex = filtered.findIndex(t => t.id === teamId);
    if (sourceIndex === -1) return;

    const newOrder = [...filtered];
    const [moved] = newOrder.splice(sourceIndex, 1);
    const insertAt = overIndex > sourceIndex ? overIndex - 1 : overIndex;
    newOrder.splice(insertAt, 0, moved);

    if (newOrder.every((t, i) => t.id === filtered[i]?.id)) return;
    try {
      await updateTeamPositions(newOrder.map((t, i) => ({ id: t.id, position: i })));
    } catch (err) {
      console.error('Failed to reorder teams:', err);
    }
  };

  const handleArchive = async (teamId: string) => {
    try {
      await updateTeam(teamId, { isActive: false });
    } catch (err) {
      console.error('Failed to archive team:', err);
    }
  };

  const handleDelete = async (teamId: string) => {
    try {
      await deleteTeam(teamId);
    } catch (err: any) {
      console.error('Failed to delete team:', err);
      alert(`Delete failed: ${err?.message ?? err}`);
    }
  };

  const handleRemove = async (teamId: string, memberId: string) => {
    try {
      const team = teams.find((t) => t.id === teamId);
      await removeTeamMember(teamId, memberId);
      if (team?.teamRepresentative === memberId) {
        await updateTeam(teamId, { teamRepresentative: '' });
      }
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 40) {
      setVisibleCount(prev => Math.min(prev + PAGE_SIZE, filtered.length));
    }
  };

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 40) {
      setVisibleCount(prev => Math.min(prev + PAGE_SIZE, filtered.length));
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex gap-4" style={{ height: containerHeight ?? 'calc(100vh - 8vh - 140px)' }}>

        {/* ── Left Panel ── */}
        <div className="flex-1 flex flex-col min-w-0 bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden h-full">

          {/* Header: title + search + New Team */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex-shrink-0 px-4 py-3 border-b border-zinc-700/30 bg-zinc-900/60 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-zinc-700/50 rounded-lg flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-zinc-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100 leading-tight">Teams ({filtered.length})</h2>
                <p className="text-[11px] text-zinc-500 leading-tight">
                  {readOnly ? 'Your teams' : 'Manage teams and their members'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="relative">
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search teams..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-zinc-800/50 border border-zinc-600/30 rounded-lg text-xs text-zinc-200 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/50 w-40"
                />
              </div>

              {!readOnly && (
                <button
                  onClick={() => setShowCreate(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-100 text-xs font-medium rounded-lg transition-all whitespace-nowrap"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  New Team
                </button>
              )}
            </div>
          </motion.div>

          {/* Columns area */}
          {loading && teams.length === 0 ? (
            <div className="flex gap-3 p-4 flex-1 overflow-hidden">
              {[...Array(4)].map((_, i) => (
                <ColumnSkeleton key={i} index={i} />
              ))}
            </div>
          ) : (
            <div
              ref={scrollRef}
              className="flex-1 overflow-x-auto overflow-y-hidden p-4 min-h-0"
              style={{ scrollbarWidth: 'none' }}
              onWheel={onWheel}
              onScroll={onScroll}
              onDragOver={!readOnly ? handleColumnsDragOver : undefined}
              onDrop={!readOnly ? handleColumnsDrop : undefined}
              onDragLeave={!readOnly ? (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setTeamDrag(prev => ({ ...prev, overIndex: null }));
                }
              } : undefined}
            >
              <div className="flex gap-3 h-full items-start" style={{ minWidth: 'max-content' }}>
                {displayedTeams.map((team, i) => (
                  <React.Fragment key={team.id}>
                    {/* Drop indicator before this column */}
                    <AnimatePresence>
                      {teamDrag.id && teamDrag.id !== team.id && teamDrag.overIndex === i && (
                        <motion.div
                          initial={{ opacity: 0, scaleY: 0 }}
                          animate={{ opacity: 1, scaleY: 1 }}
                          exit={{ opacity: 0, scaleY: 0 }}
                          className="w-0.5 self-stretch bg-zinc-400/70 rounded-full flex-shrink-0"
                        />
                      )}
                    </AnimatePresence>
                    <div data-column style={{ height: '100%' }}>
                      <TeamColumn
                        team={team}
                        members={getTeamMembers(team)}
                        colorIdx={i}
                        totalUsers={allMembers.length}
                        isDragOver={!readOnly && dragOver === team.id}
                        motionIndex={i}
                        onDragOver={readOnly ? undefined : (e) => handleDragOver(e, team.id)}
                        onDragLeave={readOnly ? undefined : handleDragLeave}
                        onDrop={readOnly ? undefined : (e) => handleDrop(e, team.id)}
                        onEdit={readOnly ? undefined : setEditing}
                        onRemove={readOnly ? undefined : handleRemove}
                        onArchive={readOnly ? undefined : handleArchive}
                        onDelete={readOnly ? undefined : handleDelete}
                        onTeamDragStart={readOnly ? undefined : handleTeamDragStart}
                        onTeamDragEnd={readOnly ? undefined : handleTeamDragEnd}
                        onMemberDragStart={readOnly ? undefined : handleMemberDragStart}
                      />
                    </div>
                  </React.Fragment>
                ))}

                {/* Drop indicator at end */}
                <AnimatePresence>
                  {teamDrag.id && teamDrag.overIndex === displayedTeams.length && (
                    <motion.div
                      initial={{ opacity: 0, scaleY: 0 }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      exit={{ opacity: 0, scaleY: 0 }}
                      className="w-0.5 self-stretch bg-zinc-400/70 rounded-full flex-shrink-0"
                    />
                  )}
                </AnimatePresence>

                {displayedTeams.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center justify-center flex-1 text-zinc-600 text-sm"
                  >
                    {search ? 'No teams match your search.' : 'No teams yet. Create one to get started.'}
                  </motion.div>
                )}
              </div>
            </div>
          )}

          {/* Footer */}
          {filtered.length > 0 && (
            <div className="flex-shrink-0 px-4 py-1.5 border-t border-zinc-800/50 text-center text-[11px] text-zinc-600">
              {filtered.length <= PAGE_SIZE
                ? `Showing all ${filtered.length} team${filtered.length !== 1 ? 's' : ''}`
                : `Showing ${Math.min(visibleCount, filtered.length)} of ${filtered.length} teams`}
            </div>
          )}
        </div>

        {/* ── Right Sidebar — hidden in read-only mode ── */}
        {!readOnly && (
          loading && allMembers.length === 0 ? (
            <SidebarSkeleton />
          ) : (
            <MembersSidebar members={allMembers} onDragStart={handleDragStart} />
          )
        )}

      {/* Modals */}
      {showCreate && (
        <CreateTeamModal
          isOpen={showCreate}
          onClose={() => setShowCreate(false)}
          currentUserId={currentUserId}
        />
      )}
      {editing && (
        <EditTeamModal
          isOpen={!!editing}
          onClose={() => setEditing(null)}
          team={editing}
        />
      )}
    </div>
  );
}
