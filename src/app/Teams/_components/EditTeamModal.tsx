'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoClose, IoChevronDown } from 'react-icons/io5';
import { X, AlertTriangle } from 'lucide-react';
import { Team, UpdateTeamData, TEAM_REPRESENTATIVE_TYPES } from '../_types/team.types';
import { useUpdateTeam } from '../_hooks/useTeams';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import Portal from '../../forumshift1/_components/Portal';
import { IconPicker } from '../../forumshift1/_components/IconPicker';
import { IconConfig } from '../../forumshift1/_types/forums';

// ── Shared constants ──────────────────────────────────────────────────────────

const COLOR_OPTIONS = [
  { value: '#71717A', label: 'Zinc' },
  { value: '#EF4444', label: 'Red' },
  { value: '#F59E0B', label: 'Amber' },
  { value: '#10B981', label: 'Emerald' },
  { value: '#8B5CF6', label: 'Violet' },
  { value: '#EC4899', label: 'Pink' },
  { value: '#06B6D4', label: 'Cyan' },
  { value: '#F97316', label: 'Orange' },
];

const DEFAULT_ICON: IconConfig = { iconName: 'FiMessageSquare', color: '#71717A', size: 24 };

// ── Sub-components ────────────────────────────────────────────────────────────

function FieldSkeleton({ height = 'h-[42px]' }: { height?: string }) {
  return <div className={`${height} bg-zinc-800/40 border border-zinc-700/30 rounded-lg animate-pulse`} />;
}

function ColorDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });

  const selected = COLOR_OPTIONS.find((c) => c.value === value) ?? COLOR_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
        menuRef.current && !menuRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    setTimeout(() => document.addEventListener('mousedown', handler), 0);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: r.left, width: r.width });
    }
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 text-left focus:border-zinc-600 outline-none transition-colors flex items-center justify-between h-[42px] text-sm"
      >
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: selected.value }} />
          <span className="text-zinc-100">{selected.label}</span>
        </div>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <IoChevronDown className="w-4 h-4 text-zinc-400" />
        </motion.div>
      </button>

      <AnimatePresence>
        {open && (
          <Portal>
            <motion.div
              ref={menuRef}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
              className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-lg shadow-2xl overflow-hidden"
            >
              <div className="max-h-44 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                {COLOR_OPTIONS.map((opt, i) => (
                  <motion.button
                    key={opt.value}
                    type="button"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => { onChange(opt.value); setOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-zinc-800/70 transition-colors text-sm ${
                      value === opt.value ? 'bg-zinc-800/50 text-zinc-100' : 'text-zinc-200'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: opt.value }} />
                    <span className="font-medium">{opt.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </Portal>
        )}
      </AnimatePresence>
    </div>
  );
}

function RepAvatar({ name, profileImage, size = 'sm' }: { name: string; profileImage?: string; size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-[10px]';
  if (profileImage) {
    return <img src={profileImage} alt={name} className={`${dim} rounded-full object-cover flex-shrink-0`} />;
  }
  return (
    <div className={`${dim} rounded-full bg-zinc-700 flex items-center justify-center font-semibold text-zinc-300 flex-shrink-0`}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function RepDropdown({
  representatives,
  value,
  onChange,
}: {
  representatives: { id: string; name: string; type: string; profileImage?: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });

  const selected = representatives.find(r => r.id === value) ?? null;
  const filtered = search.trim()
    ? representatives.filter(r => r.name.toLowerCase().includes(search.toLowerCase()))
    : representatives;

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
        menuRef.current && !menuRef.current.contains(e.target as Node)
      ) { setOpen(false); setSearch(''); }
    };
    setTimeout(() => document.addEventListener('mousedown', handler), 0);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: r.left, width: r.width });
    }
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(p => !p)}
        className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-left focus:border-zinc-600 outline-none transition-colors flex items-center justify-between h-[42px] text-sm"
      >
        {selected ? (
          <div className="flex items-center gap-2">
            <RepAvatar name={selected.name} profileImage={selected.profileImage} size="sm" />
            <span className="text-zinc-100 truncate">{selected.name}</span>
          </div>
        ) : (
          <span className="text-zinc-500">Select representative...</span>
        )}
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <IoChevronDown className="w-4 h-4 text-zinc-400 flex-shrink-0" />
        </motion.div>
      </button>

      <AnimatePresence>
        {open && (
          <Portal>
            <motion.div
              ref={menuRef}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
              className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700/60 rounded-lg shadow-2xl overflow-hidden"
            >
              <div className="p-2 border-b border-zinc-800/60">
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search by name..."
                  className="w-full px-2.5 py-1.5 bg-zinc-800 border border-zinc-700/40 rounded text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-600 transition-colors"
                />
              </div>
              <div className="max-h-44 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                {filtered.length === 0 ? (
                  <p className="text-center text-zinc-600 text-xs py-4">No representatives found</p>
                ) : filtered.map((rep, i) => (
                  <motion.button
                    key={rep.id}
                    type="button"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.025 }}
                    onClick={() => { onChange(rep.id); setSearch(''); setOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-800/70 transition-colors text-sm ${
                      value === rep.id ? 'bg-zinc-800/50' : ''
                    }`}
                  >
                    <RepAvatar name={rep.name} profileImage={rep.profileImage} size="md" />
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-zinc-100 truncate text-xs font-medium">{rep.name}</p>
                      <p className="text-zinc-500 truncate text-[10px]">{rep.type}</p>
                    </div>
                    {value === rep.id && (
                      <svg className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </Portal>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

interface EditTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: Team;
}

export function EditTeamModal({ isOpen, onClose, team }: EditTeamModalProps) {
  const [teamName, setTeamName] = useState(team.teamName);
  const [teamDescription, setTeamDescription] = useState(team.teamDescription);
  const [teamRepresentative, setTeamRepresentative] = useState(team.teamRepresentative);
  const [teamMembers, setTeamMembers] = useState<string[]>([...team.teamMembers]);
  const [iconConfig, setIconConfig] = useState<IconConfig>({
    iconName: team.metadata?.iconName ?? DEFAULT_ICON.iconName,
    color: team.metadata?.color ?? DEFAULT_ICON.color,
    size: DEFAULT_ICON.size,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { invitedUsers, loading: profilesLoading } = useGlobalUserData();
  const updateTeamMutation = useUpdateTeam();

  useEffect(() => {
    setTeamName(team.teamName);
    setTeamDescription(team.teamDescription);
    setTeamRepresentative(team.teamRepresentative);
    setTeamMembers([...team.teamMembers]);
    setIconConfig({
      iconName: team.metadata?.iconName ?? DEFAULT_ICON.iconName,
      color: team.metadata?.color ?? DEFAULT_ICON.color,
      size: DEFAULT_ICON.size,
    });
    setError(null);
  }, [team.id]);

  const allUsers = useMemo(() => {
    if (!invitedUsers) return [];
    return Object.entries(invitedUsers).map(([id, u]: [string, any]) => ({
      id,
      name: u.name && u.name !== '-' ? u.name : (u.email?.split('@')[0] ?? id),
      type: (u.type ?? '') as string,
      profileImage: (u.profileImage as string | undefined) ?? undefined,
    }));
  }, [invitedUsers]);

  const representatives = useMemo(() =>
    allUsers.filter(u =>
      TEAM_REPRESENTATIVE_TYPES.includes(u.type as any) ||
      u.type === 'ADMIN' ||
      u.type === 'General Agents'
    ), [allUsers]);

  const currentMembers = useMemo(() =>
    teamMembers
      .map(id => allUsers.find(u => u.id === id))
      .filter(Boolean) as typeof allUsers,
    [teamMembers, allUsers]);

  const removeMember = (id: string) => {
    setTeamMembers(prev => prev.filter(m => m !== id));
    if (teamRepresentative === id) setTeamRepresentative('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) { setError('Team name is required.'); return; }
    if (!teamDescription.trim()) { setError('Description is required.'); return; }
    setIsSubmitting(true);
    setError(null);
    try {
      const updates: UpdateTeamData = {
        teamName: teamName.trim(),
        teamDescription: teamDescription.trim(),
        teamRepresentative,
        teamMembers,
        metadata: { iconName: iconConfig.iconName, color: iconConfig.color },
      };
      await updateTeamMutation.mutateAsync({ teamId: team.id, updates });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update team.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="bg-zinc-900/30 backdrop-blur-lg rounded-lg border border-white/10 p-6 w-full max-w-lg"
          >
            {/* Header */}
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xl font-semibold text-zinc-100">Edit Team</h2>
              <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200 p-1 transition-colors">
                <IoClose size={20} />
              </button>
            </div>

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mb-4 p-3 bg-red-900/20 border border-red-700/50 rounded-lg flex items-center gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                  <span className="text-red-300 text-xs">{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Team Name */}
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 }}>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Team Name *</label>
                {profilesLoading ? <FieldSkeleton /> : (
                  <input
                    type="text"
                    value={teamName}
                    onChange={e => setTeamName(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-600 focus:border-zinc-600 outline-none transition-colors text-sm h-[42px]"
                  />
                )}
              </motion.div>

              {/* Description */}
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.07 }}>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Description *</label>
                {profilesLoading ? <FieldSkeleton height="h-16" /> : (
                  <textarea
                    value={teamDescription}
                    onChange={e => setTeamDescription(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-zinc-600 focus:border-zinc-600 outline-none transition-colors text-sm resize-none"
                  />
                )}
              </motion.div>

              {/* Representative */}
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.10 }}>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Team Representative</label>
                {profilesLoading ? <FieldSkeleton /> : (
                  <RepDropdown
                    representatives={representatives}
                    value={teamRepresentative}
                    onChange={setTeamRepresentative}
                  />
                )}
              </motion.div>

              {/* Icon + Color */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.13 }}
                className="grid grid-cols-2 gap-3"
              >
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Team Icon</label>
                  {profilesLoading ? <FieldSkeleton /> : (
                    <IconPicker selectedIcon={iconConfig} onIconChange={setIconConfig} />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Icon Color</label>
                  {profilesLoading ? <FieldSkeleton /> : (
                    <ColorDropdown
                      value={iconConfig.color ?? '#71717A'}
                      onChange={(c) => setIconConfig(prev => ({ ...prev, color: c }))}
                    />
                  )}
                </div>
              </motion.div>

              {/* Current Members */}
              {currentMembers.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }}>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Members ({currentMembers.length})
                  </label>
                  <div
                    className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    {currentMembers.map(m => {
                      const isRep = m.id === teamRepresentative;
                      return (
                        <div
                          key={m.id}
                          className="flex items-center gap-2.5 px-2.5 py-2 bg-zinc-800/40 border border-zinc-700/30 rounded-lg"
                        >
                          {m.profileImage ? (
                            <img src={m.profileImage} alt={m.name} className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-zinc-700 flex items-center justify-center text-[10px] font-semibold text-zinc-300 flex-shrink-0">
                              {m.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-zinc-200 text-xs font-medium truncate leading-tight">{m.name}</p>
                            <p className="text-zinc-500 text-[10px] truncate leading-tight">{m.type}</p>
                          </div>
                          {isRep && (
                            <span className="text-[9px] font-bold text-zinc-300 bg-zinc-700/60 border border-zinc-600/40 rounded px-1 py-0.5 flex-shrink-0">
                              REP
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeMember(m.id)}
                            className="text-zinc-600 hover:text-red-400 transition-colors flex-shrink-0 p-0.5"
                            title="Remove from team"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* Submit */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.19 }}
                className="flex justify-end"
              >
                <button
                  type="submit"
                  disabled={isSubmitting || !teamName.trim() || !teamDescription.trim()}
                  className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium text-sm flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Saving...
                    </>
                  ) : 'Save Changes'}
                </button>
              </motion.div>

            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
