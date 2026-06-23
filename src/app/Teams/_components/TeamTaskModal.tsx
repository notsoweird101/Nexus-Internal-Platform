'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoClose } from 'react-icons/io5';
import { Plus, Trash2, CheckCircle2, Circle, Clock, AlertCircle, Eye } from 'lucide-react';
import { useTeamsStore } from '../_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useTeamTasks } from '../_hooks/useTeamTasks';
import { TeamTaskService } from '../_services/team-task-service';
import { TeamTask } from '../_types/team.types';
import { useServerSession } from '@/app/_providers/SessionClientProvider';

// ── Helpers ───────────────────────────────────────────────────────────────────

const PRIORITY_STYLES: Record<TeamTask['priority'], string> = {
  low: 'text-zinc-400 bg-zinc-800/60 border-zinc-700/40',
  medium: 'text-amber-400 bg-amber-900/20 border-amber-700/30',
  high: 'text-red-400 bg-red-900/20 border-red-700/30',
};

const STATUS_ICONS: Record<TeamTask['status'], React.ReactNode> = {
  todo:        <Circle size={14} className="text-zinc-500" />,
  in_progress: <Clock size={14} className="text-amber-400" />,
  review:      <Eye size={14} className="text-purple-400" />,
  done:        <CheckCircle2 size={14} className="text-emerald-400" />,
};

function MiniAvatar({ name, profileImage }: { name: string; profileImage?: string }) {
  if (profileImage) return <img src={profileImage} alt={name} className="w-5 h-5 rounded-full object-cover flex-shrink-0" />;
  return (
    <div className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center text-[9px] font-semibold text-zinc-300 flex-shrink-0">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

// ── Create Task Form ──────────────────────────────────────────────────────────

function CreateTaskForm({
  teamId,
  memberOptions,
  onDone,
  createdBy,
}: {
  teamId: string;
  memberOptions: { id: string; name: string; profileImage?: string }[];
  onDone: () => void;
  createdBy: string;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState<string[]>([]);
  const [priority, setPriority] = useState<TeamTask['priority']>('medium');
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) =>
    setAssignedTo(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await TeamTaskService.create({ teamId, title: title.trim(), description: description.trim() || undefined, assignedTo, priority }, createdBy);
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-3 bg-zinc-800/40 border border-zinc-700/40 rounded-xl space-y-3 mb-3">
      <input
        autoFocus
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="Task title..."
        className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-600 outline-none border-b border-zinc-700/50 pb-1.5"
      />
      <textarea
        value={description}
        onChange={e => setDescription(e.target.value)}
        placeholder="Description (optional)"
        rows={2}
        className="w-full bg-transparent text-xs text-zinc-400 placeholder-zinc-600 outline-none resize-none"
      />

      {/* Priority */}
      <div className="flex gap-1.5">
        {(['low', 'medium', 'high'] as const).map(p => (
          <button
            key={p}
            type="button"
            onClick={() => setPriority(p)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border capitalize transition-colors ${
              priority === p ? PRIORITY_STYLES[p] : 'text-zinc-600 border-zinc-800'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Assignees */}
      {memberOptions.length > 0 && (
        <div>
          <p className="text-[10px] text-zinc-500 mb-1.5">Assign to</p>
          <div className="flex flex-wrap gap-1.5">
            {memberOptions.map(m => {
              const sel = assignedTo.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggle(m.id)}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] border transition-colors ${
                    sel ? 'bg-zinc-700/60 border-zinc-600/60 text-zinc-100' : 'border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-400'
                  }`}
                >
                  <MiniAvatar name={m.name} profileImage={m.profileImage} />
                  {m.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onDone} className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || saving}
          className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-100 text-xs font-medium rounded-lg border border-zinc-600 disabled:opacity-40 transition-colors"
        >
          {saving ? 'Creating…' : 'Create Task'}
        </button>
      </div>
    </form>
  );
}

// ── Task Card ─────────────────────────────────────────────────────────────────

function TaskCard({
  task,
  memberMap,
  readOnly,
}: {
  task: TeamTask;
  memberMap: Record<string, { name: string; profileImage?: string }>;
  readOnly: boolean;
}) {
  const cycleStatus = async () => {
    const cycle: Record<TeamTask['status'], TeamTask['status']> = {
      todo: 'in_progress', in_progress: 'review', review: 'done', done: 'todo',
    };
    await TeamTaskService.update(task.id, { status: cycle[task.status] });
  };

  return (
    <div className="flex items-start gap-2.5 px-3 py-2.5 bg-zinc-800/30 hover:bg-zinc-800/50 border border-zinc-700/30 rounded-lg transition-colors group">
      <button onClick={cycleStatus} disabled={readOnly} className="mt-0.5 flex-shrink-0 disabled:cursor-default">
        {STATUS_ICONS[task.status]}
      </button>

      <div className="flex-1 min-w-0">
        <p className={`text-xs font-medium leading-tight ${task.status === 'done' ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{task.description}</p>
        )}
        {task.assignedTo.length > 0 && (
          <div className="flex items-center gap-1 mt-1.5">
            {task.assignedTo.map(id => {
              const m = memberMap[id];
              return m ? <MiniAvatar key={id} name={m.name} profileImage={m.profileImage} /> : null;
            })}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border capitalize ${PRIORITY_STYLES[task.priority]}`}>
          {task.priority}
        </span>
        {!readOnly && (
          <button
            onClick={() => TeamTaskService.remove(task.id)}
            className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

interface TeamTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  readOnly?: boolean;
}

export function TeamTaskModal({ isOpen, onClose, readOnly = false }: TeamTaskModalProps) {
  const { session } = useServerSession();
  const teams = useTeamsStore(s => s.teams);
  const { invitedUsers } = useGlobalUserData();
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const { tasks, loading } = useTeamTasks(selectedTeamId);

  const activeTeams = useMemo(() => teams.filter(t => t.isActive), [teams]);

  // Auto-select first team
  const selectedTeam = teams.find(t => t.id === selectedTeamId) ?? null;

  const memberOptions = useMemo(() => {
    if (!selectedTeam || !invitedUsers) return [];
    return [...new Set([...selectedTeam.teamMembers, selectedTeam.teamRepresentative].filter(Boolean))]
      .map(id => {
        const u = (invitedUsers as any)[id];
        if (!u) return null;
        return {
          id,
          name: u.name && u.name !== '-' ? u.name : (u.email?.split('@')[0] ?? id),
          profileImage: u.profileImage ?? undefined,
        };
      })
      .filter(Boolean) as { id: string; name: string; profileImage?: string }[];
  }, [selectedTeam, invitedUsers]);

  const memberMap = useMemo(() =>
    Object.fromEntries(memberOptions.map(m => [m.id, m])),
    [memberOptions]
  );

  const grouped = useMemo(() => ({
    todo:        tasks.filter(t => t.status === 'todo'),
    in_progress: tasks.filter(t => t.status === 'in_progress'),
    review:      tasks.filter(t => t.status === 'review'),
    done:        tasks.filter(t => t.status === 'done'),
  }), [tasks]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="bg-zinc-900/60 backdrop-blur-xl rounded-xl border border-white/10 w-full max-w-3xl h-[80vh] flex overflow-hidden"
          >
            {/* Team list sidebar */}
            <div className="w-52 flex-shrink-0 border-r border-zinc-700/40 flex flex-col">
              <div className="p-4 border-b border-zinc-700/30">
                <h2 className="text-sm font-semibold text-zinc-100">Task Allocation</h2>
                <p className="text-[10px] text-zinc-500 mt-0.5">Select a team</p>
              </div>
              <div className="flex-1 overflow-y-auto p-2" style={{ scrollbarWidth: 'none' }}>
                {activeTeams.map(team => (
                  <button
                    key={team.id}
                    onClick={() => { setSelectedTeamId(team.id); setShowCreate(false); }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors mb-0.5 ${
                      selectedTeamId === team.id
                        ? 'bg-zinc-700/60 text-zinc-100'
                        : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                    }`}
                  >
                    <p className="font-medium truncate">{team.teamName}</p>
                    <p className="text-[10px] text-zinc-600 mt-0.5">{team.teamMembers.length} members</p>
                  </button>
                ))}
                {activeTeams.length === 0 && (
                  <p className="text-center text-zinc-600 text-[11px] py-6">No teams yet</p>
                )}
              </div>
            </div>

            {/* Tasks area */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-700/30 flex-shrink-0">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {selectedTeam ? selectedTeam.teamName : 'Select a team'}
                  </h3>
                  {selectedTeam && (
                    <p className="text-[10px] text-zinc-500 mt-0.5">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {selectedTeam && !readOnly && (
                    <button
                      onClick={() => setShowCreate(p => !p)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-700/60 hover:bg-zinc-700 border border-zinc-600/50 text-zinc-200 text-xs rounded-lg transition-colors"
                    >
                      <Plus size={13} />
                      New Task
                    </button>
                  )}
                  <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-zinc-200 transition-colors">
                    <IoClose size={18} />
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-4 min-h-0" style={{ scrollbarWidth: 'none' }}>
                {!selectedTeam && (
                  <div className="flex items-center justify-center h-full text-zinc-600 text-sm">
                    Select a team to view tasks
                  </div>
                )}

                {selectedTeam && (
                  <>
                    {showCreate && (
                      <CreateTaskForm
                        teamId={selectedTeam.id}
                        memberOptions={memberOptions}
                        createdBy={session?.userId ?? ''}
                        onDone={() => setShowCreate(false)}
                      />
                    )}

                    {loading && tasks.length === 0 && (
                      <div className="space-y-2">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="h-14 bg-zinc-800/30 rounded-lg animate-pulse" />
                        ))}
                      </div>
                    )}

                    {!loading && tasks.length === 0 && !showCreate && (
                      <div className="flex flex-col items-center justify-center h-40 text-zinc-600">
                        <AlertCircle size={24} className="mb-2 opacity-40" />
                        <p className="text-sm">No tasks yet</p>
                        {!readOnly && (
                          <button
                            onClick={() => setShowCreate(true)}
                            className="mt-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                          >
                            Create the first task
                          </button>
                        )}
                      </div>
                    )}

                    {/* Grouped by status */}
                    {(['todo', 'in_progress', 'review', 'done'] as const).map(status => {
                      const group = grouped[status];
                      if (group.length === 0) return null;
                      const label = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' }[status];
                      return (
                        <div key={status} className="mb-5">
                          <div className="flex items-center gap-2 mb-2">
                            {STATUS_ICONS[status]}
                            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">{label}</span>
                            <span className="text-[10px] text-zinc-600">({group.length})</span>
                          </div>
                          <div className="space-y-1.5">
                            {group.map(task => (
                              <TaskCard key={task.id} task={task} memberMap={memberMap} readOnly={readOnly} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
