'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  format, addMonths, subMonths,
  startOfMonth, endOfMonth, eachDayOfInterval,
  isSameDay, isSameMonth,
} from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import {
  X, Edit3, Trash2, Save, Send, MessageCircle,
  CheckCircle2, Circle, ChevronDown, ChevronLeft,
  ChevronRight, Check, Search,
} from 'lucide-react';
import { TeamTask, TeamTaskComment, TeamTaskStatus } from '../_types/team.types';
import { TeamTaskService } from '../_services/team-task-service';
import { useTeamsStore } from '../_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useIsAdmin, useIsTeamLead } from '../../hooks/usePermissions';
import { useServerSession } from '../../_providers/SessionClientProvider';
import { GlobalUserAvatar } from '../../components/GlobalUserAvatar';

function tsToDate(ts: Timestamp | Date | undefined): Date | null {
  if (!ts) return null;
  if (ts instanceof Timestamp) return ts.toDate();
  return ts as Date;
}

// ── Status / Priority configs ─────────────────────────────────────────────────

const STATUS_CFG: Record<TeamTaskStatus, { label: string; cls: string; dot: string }> = {
  todo:        { label: 'To Do',       cls: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30',   dot: 'bg-zinc-400' },
  in_progress: { label: 'In Progress', cls: 'text-blue-400 bg-blue-500/10 border-blue-500/30',   dot: 'bg-blue-400' },
  review:      { label: 'Review',      cls: 'text-purple-400 bg-purple-500/10 border-purple-500/30', dot: 'bg-purple-400' },
  done:        { label: 'Done',        cls: 'text-green-400 bg-green-500/10 border-green-500/30', dot: 'bg-green-400' },
};

const PRIORITY_CFG: Record<TeamTask['priority'], { label: string; cls: string; dot: string }> = {
  high:   { label: 'High',   cls: 'text-red-400 bg-red-500/10 border-red-500/30',       dot: 'bg-red-400' },
  medium: { label: 'Medium', cls: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-400' },
  low:    { label: 'Low',    cls: 'text-green-400 bg-green-500/10 border-green-500/30',  dot: 'bg-green-400' },
};

// ── CustomDatePicker (zinc-themed, shared with analytics) ────────────────────

export function CustomDatePicker({ value, onChange, onClose, align = 'left' }: { value: string; onChange: (v: string) => void; onClose: () => void; align?: 'left' | 'right' }) {
  const [month, setMonth] = useState(value ? new Date(value) : new Date());
  const [sel, setSel] = useState<Date | null>(value ? new Date(value) : null);
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });

  const pick = (d: Date) => { setSel(d); onChange(format(d, 'yyyy-MM-dd')); onClose(); };

  return (
    <div className={`absolute top-full ${align === 'right' ? 'right-0' : 'left-0'} mt-1 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl z-50 p-4 w-72`}>
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setMonth(subMonths(month, 1))} className="p-1 hover:bg-zinc-800 rounded-lg transition-colors">
          <ChevronLeft className="w-4 h-4 text-zinc-400" />
        </button>
        <span className="text-zinc-200 text-sm font-medium">{format(month, 'MMMM yyyy')}</span>
        <button onClick={() => setMonth(addMonths(month, 1))} className="p-1 hover:bg-zinc-800 rounded-lg transition-colors">
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 mb-3">
        {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
          <div key={d} className="text-center text-[10px] text-zinc-600 py-1">{d}</div>
        ))}
        {Array.from({ length: startOfMonth(month).getDay() }).map((_, i) => <div key={`e${i}`} />)}
        {days.map(d => (
          <button
            key={d.toISOString()}
            onClick={() => pick(d)}
            className={`p-1.5 text-xs rounded-lg transition-colors ${
              sel && isSameDay(d, sel)
                ? 'bg-zinc-600 text-zinc-100 font-semibold'
                : isSameMonth(d, month)
                ? 'text-zinc-300 hover:bg-zinc-800'
                : 'text-zinc-700'
            }`}
          >{format(d, 'd')}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => { onChange(''); onClose(); }} className="flex-1 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-lg transition-colors">Clear</button>
        <button onClick={onClose} className="flex-1 py-1.5 text-xs bg-zinc-700 hover:bg-zinc-600 text-zinc-200 rounded-lg transition-colors">Close</button>
      </div>
    </div>
  );
}

// ── CustomSelect (single-value dropdown) ─────────────────────────────────────

function CustomSelect<T extends string>({
  value, onChange, options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; dot?: string; cls?: string }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find(o => o.value === value);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm text-zinc-200 hover:border-zinc-600 transition-colors"
      >
        {current?.dot && <span className={`w-2 h-2 rounded-full flex-shrink-0 ${current.dot}`} />}
        <span className="flex-1 text-left">{current?.label}</span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl z-50 overflow-hidden">
          {options.map(opt => (
            <button
              key={opt.value}
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors text-left"
            >
              {opt.dot && <span className={`w-2 h-2 rounded-full flex-shrink-0 ${opt.dot}`} />}
              <span className="flex-1">{opt.label}</span>
              {value === opt.value && <Check className="w-3 h-3 text-zinc-400 flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── TeamMemberMultiSelect ─────────────────────────────────────────────────────

interface MemberOption { id: string; name: string }

function TeamMemberMultiSelect({
  options, selected, onChange,
}: {
  options: MemberOption[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setOpen(false); setSearch(''); } };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const filtered = options.filter(m => m.name.toLowerCase().includes(search.toLowerCase()));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg min-h-[38px] hover:border-zinc-600 transition-colors"
      >
        <div className="flex-1 min-w-0 flex flex-wrap gap-1">
          {selected.length === 0 ? (
            <span className="text-sm text-zinc-600">Select members...</span>
          ) : (
            selected.slice(0, 4).map(id => (
              <div key={id} className="flex items-center gap-1 bg-zinc-700/60 px-1.5 py-0.5 rounded text-xs text-zinc-300">
                <GlobalUserAvatar userId={id} size="xs" showTooltip={false} showOnlineStatus={false} />
                <span className="truncate max-w-[60px]">
                  {options.find(m => m.id === id)?.name.split(' ')[0] ?? id}
                </span>
              </div>
            ))
          )}
          {selected.length > 4 && (
            <span className="bg-zinc-800 px-1.5 py-0.5 rounded text-[10px] text-zinc-500">+{selected.length - 4}</span>
          )}
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl z-50 overflow-hidden">
          <div className="p-2 border-b border-zinc-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search members..."
                className="w-full pl-7 pr-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
            {filtered.map(m => {
              const isSelected = selected.includes(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => toggle(m.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-zinc-800 transition-colors text-left"
                >
                  <GlobalUserAvatar userId={m.id} size="sm" showTooltip={false} showOnlineStatus={false} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-zinc-300 truncate">{m.name}</div>
                  </div>
                  <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                    isSelected ? 'bg-zinc-600 border-zinc-500' : 'border-zinc-600'
                  }`}>
                    {isSelected && <Check className="w-2.5 h-2.5 text-zinc-200" />}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-3 text-xs text-zinc-600 text-center">No members found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Comment Section ────────────────────────────────────────────────────────────

interface CommentProps {
  task: TeamTask;
  currentUserId: string;
  currentUserName: string;
  currentUserImage?: string | null;
  currentUserType: string;
}

function CommentSection({ task, currentUserId, currentUserName, currentUserImage, currentUserType }: CommentProps) {
  const isAdmin = useIsAdmin();
  const [comments, setComments] = useState<TeamTaskComment[]>([]);
  const [newText, setNewText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = TeamTaskService.subscribeToComments(task.id, setComments);
    return unsub;
  }, [task.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const sendComment = async () => {
    if (!newText.trim() || sending) return;
    setSending(true);
    try {
      await TeamTaskService.addComment(task.id, task.teamId, {
        content: newText.trim(),
        authorId: currentUserId,
        authorName: currentUserName,
        authorType: currentUserType,
        authorProfileImage: currentUserImage ?? null,
      });
      setNewText('');
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async (commentId: string) => {
    if (!editText.trim()) return;
    await TeamTaskService.updateComment(commentId, task.id, editText.trim());
    setEditingId(null);
  };

  const fmtTime = (ts: Timestamp | undefined) => {
    if (!ts) return '';
    try { return format(ts.toDate(), 'MMM d, h:mm a'); } catch { return ''; }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800/50 flex-shrink-0">
        <MessageCircle className="w-4 h-4 text-zinc-500" />
        <span className="text-sm font-medium text-zinc-300">Comments ({comments.length})</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4" style={{ scrollbarWidth: 'thin' }}>
        {comments.length === 0 && (
          <div className="text-center text-zinc-600 py-8">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs">No comments yet</p>
          </div>
        )}
        {comments.map(c => (
          <div key={c.id} className="flex gap-2">
            <GlobalUserAvatar userId={c.authorId} size="sm" showTooltip={false} showOnlineStatus={false} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-xs font-medium text-zinc-300">{c.authorName}</span>
                <span className="text-[10px] text-zinc-600">{fmtTime(c.createdAt)}</span>
                {c.isEdited && <span className="text-[9px] text-zinc-700">(edited)</span>}
              </div>
              {editingId === c.id ? (
                <div className="space-y-1">
                  <textarea
                    value={editText}
                    onChange={e => setEditText(e.target.value)}
                    rows={2}
                    className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none resize-none"
                  />
                  <div className="flex gap-1.5">
                    <button onClick={() => saveEdit(c.id)} className="px-2 py-0.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-[10px] rounded transition-colors">Save</button>
                    <button onClick={() => setEditingId(null)} className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-[10px] rounded transition-colors">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="bg-zinc-800/30 rounded-lg px-3 py-2 text-xs text-zinc-300 leading-relaxed group relative">
                  {c.content}
                  {(c.authorId === currentUserId || isAdmin) && (
                    <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {c.authorId === currentUserId && (
                        <button onClick={() => { setEditingId(c.id); setEditText(c.content); }} className="p-0.5 text-zinc-600 hover:text-zinc-300 transition-colors">
                          <Edit3 className="w-2.5 h-2.5" />
                        </button>
                      )}
                      <button onClick={() => TeamTaskService.deleteComment(c.id, task.id)} className="p-0.5 text-zinc-600 hover:text-red-400 transition-colors">
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="flex-shrink-0 px-4 py-3 border-t border-zinc-800/50">
        <div className="flex gap-2">
          <textarea
            value={newText}
            onChange={e => setNewText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendComment(); } }}
            placeholder="Write a comment..."
            rows={2}
            className="flex-1 bg-zinc-800/50 border border-zinc-700/50 rounded-lg px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none resize-none"
          />
          <button
            onClick={sendComment}
            disabled={!newText.trim() || sending}
            className="self-end p-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-zinc-200 rounded-lg transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Modal ─────────────────────────────────────────────────────────────────

interface Props {
  task: TeamTask | null;
  isOpen: boolean;
  onClose: () => void;
}

export function TeamTaskDetailModal({ task, isOpen, onClose }: Props) {
  const isAdmin = useIsAdmin();
  const isLead = useIsTeamLead();
  const { session } = useServerSession();
  const { invitedUsers } = useGlobalUserData();
  const teams = useTeamsStore(s => s.teams);

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState<TeamTaskStatus>('todo');
  const [editPriority, setEditPriority] = useState<TeamTask['priority']>('medium');
  const [editDue, setEditDue] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editAssigned, setEditAssigned] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');

  const canEdit = isAdmin || isLead;
  const canDelete = isAdmin;

  useEffect(() => {
    if (!task) return;
    setEditTitle(task.title || '');
    setEditDesc(task.description || '');
    setEditStatus(task.status);
    setEditPriority(task.priority || 'medium');
    setEditTags(task.tags || []);
    setEditAssigned(task.assignedTo || []);
    const d = tsToDate(task.dueDate);
    setEditDue(d ? format(d, 'yyyy-MM-dd') : '');
    setIsEditing(false);
    setShowDatePicker(false);
  }, [task?.id]);

  const team = task ? teams.find(t => t.id === task.teamId) : null;

  const memberOptions = React.useMemo<MemberOption[]>(() => {
    if (!team || !invitedUsers) return [];
    const ids = [...new Set([...team.teamMembers, team.teamRepresentative].filter(Boolean))];
    return ids.map(id => {
      const u = (invitedUsers as any)[id];
      if (!u) return null;
      return { id, name: u.name && u.name !== '-' ? u.name : (u.email?.split('@')[0] ?? id) };
    }).filter(Boolean) as MemberOption[];
  }, [team, invitedUsers]);

  const handleSave = async () => {
    if (!task) return;
    const updates: Partial<TeamTask> = {
      title: editTitle.trim(),
      description: editDesc.trim() || undefined,
      status: editStatus,
      priority: editPriority,
      tags: editTags,
      assignedTo: editAssigned,
    };
    if (editDue) {
      updates.dueDate = Timestamp.fromDate(new Date(editDue));
    }
    await TeamTaskService.update(task.id, updates as any);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (!task) return;
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setIsDeleting(true);
    try {
      await TeamTaskService.remove(task.id);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancel = () => {
    if (!task) return;
    setEditTitle(task.title || '');
    setEditDesc(task.description || '');
    setEditStatus(task.status);
    setEditPriority(task.priority || 'medium');
    setEditTags(task.tags || []);
    setEditAssigned(task.assignedTo || []);
    const d = tsToDate(task.dueDate);
    setEditDue(d ? format(d, 'yyyy-MM-dd') : '');
    setIsEditing(false);
    setShowDatePicker(false);
  };

  const currentUser = session?.userId ? (invitedUsers as any)?.[session.userId] : null;

  if (!isOpen || !task) return null;

  const dueDate = tsToDate(task.dueDate);

  const statusOptions = (Object.keys(STATUS_CFG) as TeamTaskStatus[]).map(k => ({
    value: k, label: STATUS_CFG[k].label, dot: STATUS_CFG[k].dot,
  }));

  const priorityOptions = (Object.keys(PRIORITY_CFG) as TeamTask['priority'][]).map(k => ({
    value: k, label: PRIORITY_CFG[k].label, dot: PRIORITY_CFG[k].dot,
  }));

  const content = (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-[999999]"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-zinc-900/30 backdrop-blur-lg border border-zinc-700/50 rounded-xl w-full max-w-5xl max-h-[88vh] overflow-hidden flex flex-col lg:flex-row shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Left: Task Details ── */}
        <div className="flex-1 flex flex-col min-h-0">

          {/* Header */}
          <div className="px-4 pt-4 pb-3 border-b border-zinc-800/50 bg-zinc-900/80 flex-shrink-0">
            {/* Title row */}
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex-1 min-w-0">
                {isEditing ? (
                  <input
                    type="text"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    className="w-full text-lg font-semibold bg-zinc-800/50 border border-zinc-700 rounded-lg px-3 py-[7px] text-zinc-100 focus:outline-none"
                    placeholder="Task title..."
                  />
                ) : (
                  <h1 className="text-lg sm:text-xl font-semibold text-zinc-100 break-words leading-tight">
                    {task.title || 'Untitled Task'}
                  </h1>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {isEditing && (
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-1 px-3 h-8 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Save className="w-3 h-3" />Save
                  </button>
                )}
                {isEditing && (
                  <button
                    onClick={handleCancel}
                    className="px-3 h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-lg text-sm transition-colors"
                  >
                    Cancel
                  </button>
                )}
                {canEdit && !isEditing && (
                  <button onClick={() => setIsEditing(true)} className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors">
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
                {canDelete && (
                  <button onClick={handleDelete} disabled={isDeleting} className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Status / Priority / Team badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-1 rounded-lg border text-xs font-medium ${PRIORITY_CFG[task.priority].cls}`}>
                {PRIORITY_CFG[task.priority].label}
              </span>
              <span className={`px-2 py-1 rounded-lg border text-xs font-medium ${STATUS_CFG[task.status].cls}`}>
                {STATUS_CFG[task.status].label}
              </span>
              {team && (
                <span className="px-2 py-1 rounded-lg border text-xs text-zinc-400 border-zinc-700/50 bg-zinc-800/30">
                  {team.teamName}
                </span>
              )}
            </div>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
            <div className="p-4 space-y-4">

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">Description</label>
                {isEditing ? (
                  <textarea
                    value={editDesc}
                    onChange={e => setEditDesc(e.target.value)}
                    rows={3}
                    className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none resize-none"
                    placeholder="Add a description..."
                  />
                ) : (
                  <div className="p-2.5 bg-zinc-800/30 rounded-lg text-zinc-300 text-sm min-h-[42px]">
                    {task.description || <span className="text-zinc-600">No description</span>}
                  </div>
                )}
              </div>

              {/* Due Date | Priority & Status (equal-height grid) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Due Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">Due Date</label>
                  {isEditing ? (
                    <div className="relative">
                      <button
                        onClick={() => setShowDatePicker(p => !p)}
                        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm text-zinc-200 hover:border-zinc-600 transition-colors text-left"
                      >
                        <span className="flex-1">
                          {editDue ? format(new Date(editDue), 'MMM dd, yyyy') : 'Select date'}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                      </button>
                      {showDatePicker && (
                        <CustomDatePicker value={editDue} onChange={setEditDue} onClose={() => setShowDatePicker(false)} />
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center px-3 h-[38px] bg-zinc-800/30 rounded-lg text-zinc-300 text-sm">
                      {dueDate ? format(dueDate, 'MMM dd, yyyy') : <span className="text-zinc-600">No due date</span>}
                    </div>
                  )}
                </div>

                {/* Priority */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">Priority</label>
                  {isEditing ? (
                    <CustomSelect value={editPriority} onChange={v => setEditPriority(v)} options={priorityOptions} />
                  ) : (
                    <div className="flex items-center px-3 h-[38px] bg-zinc-800/30 rounded-lg">
                      <span className={`flex items-center gap-1.5 text-sm font-medium ${PRIORITY_CFG[task.priority].cls.split(' ')[0]}`}>
                        <span className={`w-2 h-2 rounded-full ${PRIORITY_CFG[task.priority].dot}`} />
                        {PRIORITY_CFG[task.priority].label}
                      </span>
                    </div>
                  )}
                </div>

                {/* Status (full-width on second row) */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-500">Status</label>
                  {isEditing ? (
                    <CustomSelect value={editStatus} onChange={v => setEditStatus(v)} options={statusOptions} />
                  ) : (
                    <div className="flex items-center px-3 h-[38px] bg-zinc-800/30 rounded-lg">
                      <span className={`flex items-center gap-1.5 text-sm font-medium ${STATUS_CFG[task.status].cls.split(' ')[0]}`}>
                        <span className={`w-2 h-2 rounded-full ${STATUS_CFG[task.status].dot}`} />
                        {STATUS_CFG[task.status].label}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Assigned Members */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">
                  Assigned Members ({isEditing ? editAssigned.length : task.assignedTo.length})
                  {task.assignedToTeam && !isEditing && <span className="ml-2 text-zinc-700">(whole team)</span>}
                </label>
                {isEditing ? (
                  <TeamMemberMultiSelect options={memberOptions} selected={editAssigned} onChange={setEditAssigned} />
                ) : (
                  <div className="flex flex-wrap gap-1.5 p-2.5 bg-zinc-800/30 rounded-lg min-h-[38px]">
                    {task.assignedTo.length > 0 ? task.assignedTo.map(uid => {
                      const u = invitedUsers ? (invitedUsers as any)[uid] : null;
                      const name = u?.name && u.name !== '-' ? u.name : (u?.email?.split('@')[0] ?? uid);
                      return (
                        <div key={uid} className="flex items-center gap-1.5 bg-zinc-800 px-2 py-1 rounded-lg">
                          <GlobalUserAvatar userId={uid} size="xs" showTooltip={false} showOnlineStatus={false} />
                          <span className="text-xs text-zinc-300 truncate max-w-[80px]">{name}</span>
                        </div>
                      );
                    }) : (
                      <span className="text-zinc-600 text-sm">No members assigned</span>
                    )}
                  </div>
                )}
              </div>

              {/* Completions */}
              {task.assignedTo.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">
                    Progress ({task.completions?.length ?? 0}/{task.assignedTo.length} done)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {task.assignedTo.map(uid => {
                      const done = task.completions?.some((c: any) => c.userId === uid);
                      const u = invitedUsers ? (invitedUsers as any)[uid] : null;
                      const name = u?.name && u.name !== '-' ? u.name : (u?.email?.split('@')[0] ?? uid);
                      return (
                        <div key={uid} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
                          done ? 'border-green-500/30 bg-green-500/10' : 'border-zinc-700/50 bg-zinc-800/30'
                        }`}>
                          <GlobalUserAvatar userId={uid} size="xs" showTooltip={false} showOnlineStatus={false} />
                          <span className={`text-xs ${done ? 'text-green-400' : 'text-zinc-500'}`}>{name.split(' ')[0]}</span>
                          {done ? <CheckCircle2 className="w-3 h-3 text-green-400" /> : <Circle className="w-3 h-3 text-zinc-600" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tags */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">Tags</label>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-zinc-800/30 rounded-lg min-h-[38px]">
                  {(isEditing ? editTags : task.tags ?? []).map((tag, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-2 py-1 bg-zinc-700/60 text-zinc-300 text-xs rounded-lg border border-zinc-600/50">
                      {tag}
                      {isEditing && (
                        <button onClick={() => setEditTags(editTags.filter(t => t !== tag))} className="text-zinc-500 hover:text-zinc-300 ml-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  {isEditing && (
                    <input
                      type="text"
                      value={newTag}
                      onChange={e => setNewTag(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newTag.trim() && !editTags.includes(newTag.trim())) {
                            setEditTags([...editTags, newTag.trim()]);
                            setNewTag('');
                          }
                        }
                      }}
                      placeholder="Add tag..."
                      className="px-2 py-1 bg-zinc-800/50 border border-zinc-700 rounded-lg text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none w-24"
                    />
                  )}
                  {!isEditing && (task.tags ?? []).length === 0 && (
                    <span className="text-zinc-600 text-xs self-center">No tags</span>
                  )}
                </div>
              </div>

              {/* Links */}
              {(task.links?.length ?? 0) > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">Links</label>
                  <div className="space-y-1 p-2.5 bg-zinc-800/30 rounded-lg">
                    {task.links!.map((link, i) => (
                      <a key={i} href={link} target="_blank" rel="noopener noreferrer"
                        className="block text-xs text-zinc-400 hover:text-zinc-200 truncate underline underline-offset-2">
                        {link}
                      </a>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>

        {/* ── Right: Comments ── */}
        <div className="w-full lg:w-80 flex-shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-800/50 flex flex-col min-h-[300px] lg:max-h-[88vh]">
          {session?.userId && (
            <CommentSection
              task={task}
              currentUserId={session.userId}
              currentUserName={
                currentUser?.name && currentUser.name !== '-'
                  ? currentUser.name
                  : (currentUser?.email?.split('@')[0] ?? 'User')
              }
              currentUserImage={currentUser?.profileImage}
              currentUserType={currentUser?.type ?? 'USER'}
            />
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
