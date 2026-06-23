'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLenisContainer } from '../../hooks/useLenis';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Timestamp } from 'firebase/firestore';
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  eachDayOfInterval, isSameDay, isSameMonth,
} from 'date-fns';
import { ChevronDown, ChevronLeft, ChevronRight, Check, Search, Calendar } from 'lucide-react';
import { useTeamsStore } from '@/app/Teams/_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useAuth } from '@/app/context/AuthContext';
import { TeamTaskService } from '../_services/team-task-service';
import { CreateTeamTaskData } from '../_types/team.types';
import { GlobalUserAvatar } from '../../components/GlobalUserAvatar';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTeamId?: string;
}

// ── Animations ─────────────────────────────────────────────────────────────────

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: {
    opacity: 1, scale: 1, y: 0,
    transition: { type: 'spring' as const, duration: 0.4, bounce: 0.1, stiffness: 300, damping: 30 },
  },
  exit: { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.2 } },
};

// ── Portal helpers ─────────────────────────────────────────────────────────────

function getDropdownPos(trigger: HTMLElement): React.CSSProperties {
  const r = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - r.bottom;
  if (spaceBelow < 240) {
    return { bottom: window.innerHeight - r.top + 4, left: r.left, minWidth: r.width };
  }
  return { top: r.bottom + 4, left: r.left, minWidth: r.width };
}

// ── PortalSelect ───────────────────────────────────────────────────────────────

interface SelectOpt<T extends string> {
  value: T;
  label: string;
  dot?: string;
}

function PortalSelect<T extends string>({
  value, onChange, options, placeholder = 'Select...', searchable = false, disabled = false,
}: {
  value: T | '';
  onChange: (v: T) => void;
  options: SelectOpt<T>[];
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const [search, setSearch] = useState('');
  const btnRef = useRef<HTMLButtonElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const current = options.find(o => o.value === value);

  const filtered = useMemo(() => {
    if (!search.trim()) return options;
    return options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));
  }, [options, search]);

  const openMenu = () => {
    if (disabled || !btnRef.current) return;
    setPos(getDropdownPos(btnRef.current));
    setOpen(true);
  };

  useEffect(() => {
    if (!open) { setSearch(''); return; }
    const h = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || dropRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={openMenu}
        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {current?.dot && <span className={`w-2 h-2 rounded-full flex-shrink-0 ${current.dot}`} />}
        <span className={`flex-1 text-left truncate ${current ? 'text-zinc-200' : 'text-zinc-500'}`}>
          {current?.label ?? placeholder}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
      </button>

      {open && createPortal(
        <div
          ref={dropRef}
          className="fixed z-[99999] bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl overflow-hidden"
          style={pos}
        >
          {searchable && (
            <div className="p-2 border-b border-zinc-800">
              <div className="relative">
                <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-7 pr-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none"
                />
              </div>
            </div>
          )}
          <div className="max-h-56 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
            {filtered.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors text-left"
              >
                {opt.dot && <span className={`w-2 h-2 rounded-full flex-shrink-0 ${opt.dot}`} />}
                <span className="flex-1 truncate">{opt.label}</span>
                {value === opt.value && <Check className="w-3 h-3 text-zinc-400 flex-shrink-0" />}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-3 text-xs text-zinc-600 text-center">No options found</div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

// ── PortalDatePicker ───────────────────────────────────────────────────────────

function PortalDatePicker({
  value, onChange, disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const [month, setMonth] = useState(() => value ? new Date(value) : new Date());
  const btnRef = useRef<HTMLButtonElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const sel = value ? new Date(value) : null;

  const openPicker = () => {
    if (disabled || !btnRef.current) return;
    if (value) setMonth(new Date(value));
    setPos(getDropdownPos(btnRef.current));
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || dropRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const pick = (d: Date) => { onChange(format(d, 'yyyy-MM-dd')); setOpen(false); };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={openPicker}
        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm hover:border-zinc-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Calendar className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
        <span className={`flex-1 text-left ${value ? 'text-zinc-200' : 'text-zinc-500'}`}>
          {value ? format(new Date(value), 'MMM d, yyyy') : 'Pick a date...'}
        </span>
        {value && (
          <span
            role="button"
            onClick={e => { e.stopPropagation(); onChange(''); }}
            className="text-zinc-600 hover:text-zinc-400 transition-colors cursor-pointer"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </span>
        )}
      </button>

      {open && createPortal(
        <div
          ref={dropRef}
          className="fixed z-[99999] bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl p-4 w-72"
          style={pos}
        >
          <div className="flex items-center justify-between mb-3">
            <button type="button" onClick={() => setMonth(subMonths(month, 1))} className="p-1 hover:bg-zinc-800 rounded-lg transition-colors">
              <ChevronLeft className="w-4 h-4 text-zinc-400" />
            </button>
            <span className="text-zinc-200 text-sm font-medium">{format(month, 'MMMM yyyy')}</span>
            <button type="button" onClick={() => setMonth(addMonths(month, 1))} className="p-1 hover:bg-zinc-800 rounded-lg transition-colors">
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 mb-2">
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
              <div key={d} className="text-center text-[10px] text-zinc-600 py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5 mb-3">
            {Array.from({ length: startOfMonth(month).getDay() }).map((_, i) => <div key={`e${i}`} />)}
            {days.map(d => (
              <button
                key={d.toISOString()}
                type="button"
                onClick={() => pick(d)}
                className={`p-1.5 text-xs rounded-lg transition-colors ${
                  sel && isSameDay(d, sel) ? 'bg-zinc-600 text-zinc-100 font-semibold'
                    : isSameMonth(d, month) ? 'text-zinc-300 hover:bg-zinc-800'
                    : 'text-zinc-700'
                }`}
              >
                {format(d, 'd')}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="flex-1 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-lg transition-colors">Clear</button>
            <button type="button" onClick={() => setOpen(false)} className="flex-1 py-1.5 text-xs bg-zinc-700 hover:bg-zinc-600 text-zinc-200 rounded-lg transition-colors">Close</button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

// ── Main content ───────────────────────────────────────────────────────────────

function CreateTeamTaskContent({ isOpen, onClose, defaultTeamId }: Props) {
  const teams = useTeamsStore(s => s.teams);
  const { invitedUsers } = useGlobalUserData();
  const { userData } = useAuth();

  const sortedTeams = useMemo(
    () => [...teams].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)),
    [teams]
  );

  const allUsers = useMemo(() => {
    if (!invitedUsers) return [] as { id: string; name: string; email: string }[];
    return Object.entries(invitedUsers).map(([id, u]: [string, any]) => ({
      id,
      name: u.name && u.name !== '-' ? u.name : (u.email?.split('@')[0] ?? id),
      email: u.email ?? '',
    }));
  }, [invitedUsers]);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(defaultTeamId ?? '');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [assignedMembers, setAssignedMembers] = useState<string[]>([]);
  const [assignedToTeam, setAssignedToTeam] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lenis smooth scroll for the two scrollable areas
  const [formBodyEl, setFormBodyEl] = useState<HTMLDivElement | null>(null);
  const [sidebarListEl, setSidebarListEl] = useState<HTMLDivElement | null>(null);
  useLenisContainer(formBodyEl, { duration: 0.8, wheelMultiplier: 0.8 });
  useLenisContainer(sidebarListEl, { duration: 0.8, wheelMultiplier: 0.8 });

  useEffect(() => {
    if (isOpen) {
      setTitle(''); setDescription(''); setSelectedTeamId(defaultTeamId ?? '');
      setPriority('medium'); setDueDate(''); setTags([]); setNewTag('');
      setAssignedMembers([]); setAssignedToTeam(false); setMemberSearch(''); setError(null);
    }
  }, [isOpen, defaultTeamId]);

  const handleTeamChange = useCallback((teamId: string) => {
    setSelectedTeamId(teamId); setAssignedMembers([]); setAssignedToTeam(false); setMemberSearch('');
  }, []);

  const selectedTeam = useMemo(
    () => sortedTeams.find(t => t.id === selectedTeamId) ?? null,
    [sortedTeams, selectedTeamId]
  );

  const teamMemberList = useMemo(() => {
    if (!selectedTeam) return [] as { id: string; name: string; email: string }[];
    const memberIds = new Set(selectedTeam.teamMembers);
    return allUsers.filter(u => memberIds.has(u.id));
  }, [selectedTeam, allUsers]);

  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return teamMemberList;
    const q = memberSearch.toLowerCase();
    return teamMemberList.filter(m => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  }, [teamMemberList, memberSearch]);

  const toggleMember = useCallback((id: string) => {
    setAssignedMembers(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }, []);

  const addTag = useCallback(() => {
    const t = newTag.trim();
    if (t && !tags.includes(t)) { setTags(prev => [...prev, t]); setNewTag(''); }
  }, [newTag, tags]);

  const handleClose = useCallback(() => { if (!isSubmitting) onClose(); }, [isSubmitting, onClose]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !selectedTeamId || !userData?.id) {
      setError('Please fill in all required fields and select a team.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const team = sortedTeams.find(t => t.id === selectedTeamId);
      const data: CreateTeamTaskData = {
        teamId: selectedTeamId,
        boardId: team?.boardId ?? undefined,
        title: title.trim(),
        description: description.trim() || undefined,
        assignedTo: assignedToTeam ? teamMemberList.map(m => m.id) : assignedMembers,
        assignedToTeam,
        status: 'todo',
        priority,
        dueDate: dueDate ? Timestamp.fromDate(new Date(dueDate)) : undefined,
        ...(tags.length > 0 ? { tags } : {}),
      };
      await TeamTaskService.create(data, userData.id);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setIsSubmitting(false);
    }
  }, [title, selectedTeamId, sortedTeams, userData, description, assignedToTeam, assignedMembers, priority, dueDate, tags, handleClose, teamMemberList]);

  const teamOptions = sortedTeams.map(t => ({ value: t.id, label: t.teamName }));
  const priorityOptions = [
    { value: 'low' as const,    label: 'Low',    dot: 'bg-emerald-500' },
    { value: 'medium' as const, label: 'Medium', dot: 'bg-amber-500' },
    { value: 'high' as const,   label: 'High',   dot: 'bg-red-500' },
  ];

  return (
    <motion.div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-3"
      style={{ zIndex: 9999 }}
      variants={overlayVariants}
      initial="hidden" animate="visible" exit="exit"
      onClick={e => { if (e.target === e.currentTarget && !isSubmitting) handleClose(); }}
    >
      <motion.div
        className="bg-zinc-900/90 backdrop-blur-xl border border-zinc-700/50 rounded-xl w-full flex shadow-2xl overflow-hidden"
        style={{ maxWidth: '56rem', height: '65vh' }}
        variants={modalVariants}
        initial="hidden" animate="visible" exit="exit"
        onClick={e => e.stopPropagation()}
      >

        {/* ── Left: Form ── */}
        <div className="flex-1 flex flex-col min-w-0">

          {/* Header */}
          <div className="p-4 border-b border-zinc-800/50 flex items-center justify-between flex-shrink-0">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Create Team Task</h2>
              {selectedTeam && (
                <p className="text-xs text-zinc-400 mt-0.5">
                  Team: <span className="text-zinc-300 font-medium">{selectedTeam.teamName}</span>
                </p>
              )}
            </div>
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50 p-1 hover:bg-zinc-800/50 rounded-lg"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                className="mx-4 mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 flex-shrink-0"
                initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <svg className="w-4 h-4 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-red-400 text-xs flex-1">{error}</p>
                <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300 transition-colors">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scrollable form body */}
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            {/* Lenis wrapper — overflow-hidden hides native scrollbar, Lenis drives scroll */}
            <div ref={setFormBodyEl} className="flex-1 min-h-0 overflow-hidden">
            <div className="p-4 space-y-4">

              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Task Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 text-sm"
                  placeholder="Enter task title..."
                  required
                  disabled={isSubmitting}
                  maxLength={200}
                />
                <div className="text-[10px] text-zinc-600 mt-1 text-right">{title.length}/200</div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 resize-none text-sm"
                  placeholder="Add a description..."
                  rows={3}
                  disabled={isSubmitting}
                  maxLength={1000}
                />
              </div>

              {/* Team + Priority */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Team *</label>
                  <PortalSelect
                    value={selectedTeamId}
                    onChange={handleTeamChange}
                    options={teamOptions}
                    placeholder="Select team..."
                    searchable={sortedTeams.length > 5}
                    disabled={isSubmitting}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Priority</label>
                  <PortalSelect
                    value={priority}
                    onChange={v => setPriority(v)}
                    options={priorityOptions}
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              {/* Due Date */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Due Date</label>
                  <PortalDatePicker value={dueDate} onChange={setDueDate} disabled={isSubmitting} />
                </div>
                <div />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Tags</label>
                <AnimatePresence>
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {tags.map(tag => (
                        <motion.span
                          key={tag}
                          className="px-2 py-0.5 bg-zinc-700/50 text-zinc-300 rounded-full text-xs flex items-center gap-1 border border-zinc-600/50"
                          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.1 }}
                        >
                          {tag}
                          <button type="button" onClick={() => setTags(p => p.filter(t => t !== tag))} disabled={isSubmitting} className="text-zinc-500 hover:text-zinc-300 transition-colors">
                            <svg className="w-2 h-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </motion.span>
                      ))}
                    </div>
                  )}
                </AnimatePresence>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTag}
                    onChange={e => setNewTag(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                    className="flex-1 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 text-sm"
                    placeholder="Add a tag..."
                    disabled={isSubmitting}
                    maxLength={30}
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    disabled={!newTag.trim() || tags.includes(newTag.trim()) || isSubmitting}
                    className="px-4 py-2 bg-zinc-700/50 text-zinc-300 rounded-lg hover:bg-zinc-700/70 transition-colors disabled:opacity-50 border border-zinc-600/50 text-sm"
                  >
                    Add
                  </button>
                </div>
              </div>

            </div>{/* /Lenis content */}
            </div>{/* /Lenis wrapper */}

            {/* Footer */}
            <div className="p-4 border-t border-zinc-800/50 flex justify-between items-center flex-shrink-0">
              <div className="text-xs text-zinc-500">
                {assignedToTeam
                  ? 'Assigned to whole team'
                  : assignedMembers.length > 0
                  ? `${assignedMembers.length} member${assignedMembers.length !== 1 ? 's' : ''} assigned`
                  : 'No members assigned'}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50 text-sm border border-zinc-700/50 rounded-lg hover:border-zinc-600/50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || !selectedTeamId || isSubmitting}
                  className="px-6 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-100 rounded-lg transition-colors flex items-center gap-2 min-w-[110px] justify-center text-sm border border-zinc-700/50"
                >
                  {isSubmitting ? (
                    <>
                      <motion.div
                        className="w-3 h-3 border-2 border-zinc-300 border-t-transparent rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      />
                      Creating...
                    </>
                  ) : 'Create Task'}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* ── Right: Member Sidebar ── */}
        <motion.div
          className="w-72 bg-zinc-800/50 border-l border-zinc-700/50 flex flex-col flex-shrink-0"
          initial={{ x: 280, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.4, bounce: 0.1, delay: 0.05 }}
        >
          {/* Sidebar header */}
          <div className="p-4 border-b border-zinc-700/50 flex-shrink-0 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-zinc-100 text-sm">Assign Members</h3>
              {!assignedToTeam && assignedMembers.length > 0 && (
                <span className="text-xs text-zinc-400">{assignedMembers.length} selected</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => { setAssignedToTeam(v => !v); setAssignedMembers([]); }}
              disabled={isSubmitting || !selectedTeamId}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                assignedToTeam
                  ? 'bg-zinc-700/60 border-zinc-600/50 text-zinc-100'
                  : 'bg-zinc-800/40 border-zinc-700/40 text-zinc-400 hover:border-zinc-600/50 hover:text-zinc-300'
              } disabled:opacity-40 disabled:pointer-events-none`}
            >
              <div className={`w-3.5 h-3.5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                assignedToTeam ? 'bg-zinc-500 border-zinc-400' : 'border-zinc-600'
              }`}>
                {assignedToTeam && (
                  <svg className="w-2 h-2 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              Assign to whole team
            </button>
          </div>

          {/* Member search */}
          <div className="px-3 py-2.5 border-b border-zinc-700/50 flex-shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search members..."
                value={memberSearch}
                onChange={e => setMemberSearch(e.target.value)}
                className="w-full pl-7 pr-3 py-1.5 bg-zinc-700/50 border border-zinc-600/50 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 text-xs transition-colors"
                disabled={isSubmitting || !selectedTeamId || assignedToTeam}
              />
            </div>
          </div>

          {/* Members list — scrolls independently */}
          <div
            ref={setSidebarListEl}
            className={`flex-1 overflow-hidden min-h-0 ${assignedToTeam ? 'opacity-40 pointer-events-none' : ''}`}
          >
          <div className="p-3 space-y-1.5">
            {!selectedTeamId ? (
              <div className="flex flex-col items-center justify-center h-full text-zinc-600 gap-2">
                <svg className="w-10 h-10 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="text-xs">Select a team first</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="flex items-center justify-center h-full text-zinc-600 text-xs">
                {memberSearch.trim() ? 'No members match your search' : 'No members in this team'}
              </div>
            ) : (
              filteredMembers.map(member => {
                const selected = assignedMembers.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => !isSubmitting && toggleMember(member.id)}
                    className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg border transition-all ${
                      selected
                        ? 'bg-zinc-700/50 border-zinc-600/50'
                        : 'bg-zinc-800/30 border-zinc-700/40 hover:bg-zinc-800/60 hover:border-zinc-600/50'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                      selected ? 'bg-zinc-600 border-zinc-500' : 'border-zinc-600'
                    }`}>
                      {selected && <Check className="w-2.5 h-2.5 text-zinc-200" />}
                    </div>
                    <GlobalUserAvatar userId={member.id} size="sm" showTooltip={false} showOnlineStatus={false} />
                    <div className="flex-1 min-w-0 text-left">
                      <div className="text-xs font-medium text-zinc-200 truncate">{member.name}</div>
                      <div className="text-[10px] text-zinc-500 truncate">{member.email}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>{/* /Lenis content */}
          </div>{/* /Lenis wrapper */}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

// ── Public export ──────────────────────────────────────────────────────────────

export function CreateTeamTaskModal({ isOpen, onClose, defaultTeamId }: Props) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <CreateTeamTaskContent
          key="create-team-task-modal"
          isOpen={isOpen}
          onClose={onClose}
          defaultTeamId={defaultTeamId}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
