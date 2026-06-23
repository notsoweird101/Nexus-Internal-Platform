'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTeamsStore } from '@/app/Teams/_stores/teams-store';
import { useGlobalUserData } from '../../hooks/useGlobalUserData';
import { useTeamTasks } from '../_hooks/useTeamTasks';
import { Team, TeamTask } from '../_types/team.types';
import { IconRenderer } from '../../forumshift1/_components/IconRenderer';
import { AvailableIconName } from '../../forumshift1/_types/forums';
import { Timestamp } from 'firebase/firestore';
import { TeamTaskService } from '../_services/team-task-service';
import { CreateTeamTaskModal } from './CreateTeamTaskModal';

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
  high: { dot: 'bg-red-500', label: 'High', badge: 'bg-red-500/20 text-red-400 border-red-500/30' },
  medium: { dot: 'bg-amber-500', label: 'Medium', badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  low: { dot: 'bg-emerald-500', label: 'Low', badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const STATUS_CONFIG = {
  in_progress: { label: 'In Progress', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  todo: { label: 'Todo', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  done: { label: 'Done', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const MEDALS = ['🥇', '🥈', '🥉'];
const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 } as const;

function fmtDate(ts?: Timestamp): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TeamDetailView({ teamId, taskId, onBack, onTaskSelect, readOnly }: Props) {
  const teams = useTeamsStore(s => s.teams);
  const { invitedUsers } = useGlobalUserData();
  const { tasks, loading: tasksLoading } = useTeamTasks(teamId);
  const [showCreate, setShowCreate] = useState(false);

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

  const teamMembers = useMemo(() =>
    (team?.teamMembers ?? []).map(id => memberById[id]).filter(Boolean) as Member[],
    [team, memberById]
  );

  const rep = useMemo(() =>
    team?.teamRepresentative ? memberById[team.teamRepresentative] ?? null : null,
    [team, memberById]
  );

  const sortedTeams = useMemo(() =>
    [...teams].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)),
    [teams]
  );
  const teamIdx = sortedTeams.findIndex(t => t.id === teamId);
  const teamColor = team?.metadata?.color ?? TEAM_COLORS[Math.max(0, teamIdx) % TEAM_COLORS.length];

  // Tasks → member distribution
  const tasksByMember = useMemo(() => {
    const acc: Record<string, TeamTask[]> = {};
    for (const m of teamMembers) acc[m.id] = [];
    for (const task of tasks) {
      for (const mid of task.assignedTo) {
        if (!acc[mid]) acc[mid] = [];
        acc[mid].push(task);
      }
    }
    return acc;
  }, [tasks, teamMembers]);

  // Member ranking: sum priority weights of completed tasks
  const memberRanking = useMemo(() =>
    teamMembers
      .map(m => {
        const mt = tasksByMember[m.id] ?? [];
        const score = mt.filter(t => t.status === 'done').reduce((s, t) => s + PRIORITY_WEIGHT[t.priority], 0);
        return { member: m, score, completedCount: mt.filter(t => t.status === 'done').length, totalTasks: mt.length };
      })
      .sort((a, b) => b.score - a.score),
    [teamMembers, tasksByMember]
  );

  const completedTasks = tasks.filter(t => t.status === 'done').length;
  const completionRate = tasks.length > 0 ? Math.round(completedTasks / tasks.length * 100) : 0;

  const activeTask = taskId ? tasks.find(t => t.id === taskId) ?? null : null;

  const handleToggleDone = async (task: TeamTask, e: React.MouseEvent) => {
    e.stopPropagation();
    await TeamTaskService.update(task.id, {
      status: task.status === 'done' ? 'todo' : 'done',
    });
  };

  if (!team) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-600 text-sm">
        Team not found.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">

      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-zinc-500 hover:text-zinc-200 text-xs transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Teams
          </button>
          <div className="w-px h-4 bg-zinc-700" />
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${teamColor} flex items-center justify-center flex-shrink-0`}>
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
            <div>
              <h1 className="text-xl font-semibold text-zinc-100">{team.teamName}</h1>
              {team.teamDescription && <p className="text-xs text-zinc-500">{team.teamDescription}</p>}
            </div>
          </div>
        </div>
        {rep && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/50 border border-zinc-700/30 rounded-lg">
            <span className="text-[10px] text-zinc-600">Representative</span>
            <span className="w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center text-[9px] text-zinc-300">
              {rep.name.charAt(0)}
            </span>
            <span className="text-xs text-zinc-300 font-medium">{rep.name}</span>
          </div>
        )}
      </div>

      {/* Stats row */}
      <div className="flex-shrink-0 grid grid-cols-4 gap-3">
        {[
          { label: 'Members', value: teamMembers.length },
          { label: 'Total Tasks', value: tasks.length },
          { label: 'Completed', value: completedTasks },
          { label: 'Completion Rate', value: `${completionRate}%` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-zinc-900/40 border border-zinc-700/40 rounded-xl px-4 py-3">
            <div className="text-xl font-bold text-zinc-100">{value}</div>
            <div className="text-[11px] text-zinc-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Main 2-column layout */}
      <div className="flex-1 min-h-0 flex gap-4">

        {/* Left: Members + Ranking */}
        <div className="w-72 flex-shrink-0 flex flex-col gap-3 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>

          {/* Members list */}
          <div className="bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden">
            <div className="px-3 py-2.5 border-b border-zinc-700/30">
              <span className="text-sm font-medium text-zinc-200">Members ({teamMembers.length})</span>
            </div>
            <div className="p-1.5 space-y-0.5">
              {teamMembers.map(m => {
                const mt = tasksByMember[m.id] ?? [];
                const activeTasks = mt.filter(t => t.status !== 'done').length;
                const isRep = m.id === team.teamRepresentative;
                return (
                  <div key={m.id} className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-zinc-800/40 rounded-lg transition-all">
                    <span className="w-7 h-7 rounded-full bg-zinc-700 flex items-center justify-center text-xs text-zinc-300 flex-shrink-0">
                      {m.name.charAt(0)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-zinc-200 truncate">{m.name}</span>
                        {isRep && (
                          <span className="text-[8px] px-1 py-0.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded flex-shrink-0">Rep</span>
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-600">
                        {activeTasks} active · {mt.length} total
                      </div>
                    </div>
                    {mt.length > 0 && (
                      <div className="w-12 h-1 bg-zinc-800 rounded-full overflow-hidden flex-shrink-0">
                        <div
                          className="h-full bg-emerald-500/70 rounded-full"
                          style={{ width: `${mt.filter(t => t.status === 'done').length / mt.length * 100}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              {teamMembers.length === 0 && (
                <div className="py-4 text-center text-[11px] text-zinc-700">No members</div>
              )}
            </div>
          </div>

          {/* Team Ranking */}
          <div className="bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden">
            <div className="px-3 py-2.5 border-b border-zinc-700/30">
              <div className="text-sm font-medium text-zinc-200">Team Ranking</div>
              <div className="text-[10px] text-zinc-600">By completed tasks & priority weight</div>
            </div>
            <div className="p-1.5 space-y-0.5">
              {memberRanking.map(({ member, score, completedCount }, rank) => (
                <div key={member.id} className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-zinc-800/40 rounded-lg transition-all">
                  <span className="w-6 text-center flex-shrink-0">
                    {rank < 3 ? (
                      <span className="text-sm">{MEDALS[rank]}</span>
                    ) : (
                      <span className="text-xs text-zinc-600 font-medium">{rank + 1}</span>
                    )}
                  </span>
                  <span className="w-6 h-6 rounded-full bg-zinc-700 flex items-center justify-center text-[9px] text-zinc-300 flex-shrink-0">
                    {member.name.charAt(0)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-zinc-200 truncate">{member.name}</div>
                    <div className="text-[10px] text-zinc-600">{completedCount} done</div>
                  </div>
                  <span className="text-xs font-semibold text-zinc-400 flex-shrink-0">{score} pts</span>
                </div>
              ))}
              {memberRanking.length === 0 && (
                <div className="py-4 text-center text-[11px] text-zinc-700">No members to rank</div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Current Tasks */}
        <div className="flex-1 min-w-0 flex flex-col bg-zinc-900/40 border border-zinc-700/40 rounded-xl overflow-hidden">
          {/* Tasks header */}
          <div className="flex-shrink-0 px-4 py-2.5 border-b border-zinc-700/30 flex items-center justify-between">
            <div>
              <span className="text-sm font-medium text-zinc-200">Current Tasks</span>
              <span className="ml-2 text-[10px] text-zinc-600">{tasks.length} total</span>
            </div>
            {!readOnly && (
              <motion.button
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800/60 hover:bg-zinc-700/60 border border-zinc-700/50 hover:border-zinc-600/50 rounded-lg text-zinc-400 hover:text-zinc-200 text-xs font-medium transition-all duration-200"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New Task
              </motion.button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2" style={{ scrollbarWidth: 'none' }}>
            {tasksLoading ? (
              <div className="flex items-center justify-center py-12 text-[11px] text-zinc-700">Loading tasks...</div>
            ) : tasks.length === 0 ? (
              <div className="flex items-center justify-center py-12 text-[11px] text-zinc-700">
                No tasks assigned to this team yet.
              </div>
            ) : (
              tasks.map(task => {
                const assignedMembers = (task.assignedTo ?? []).map(id => memberById[id]).filter(Boolean) as Member[];
                const statusCfg = STATUS_CONFIG[task.status];
                const priorityCfg = PRIORITY_CONFIG[task.priority];
                const isSelected = task.id === taskId;
                const isDone = task.status === 'done';

                return (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => onTaskSelect(isSelected ? null : task.id)}
                    className={`group relative bg-zinc-800/40 backdrop-blur-sm border border-zinc-700/50 rounded-lg overflow-hidden cursor-pointer transition-all duration-200 hover:border-zinc-600/50 ${
                      isDone ? 'opacity-70' : ''
                    } ${isSelected ? 'ring-1 ring-zinc-500/40' : ''}`}
                  >
                    {/* Top row: badges + hover check */}
                    <div className="flex items-center justify-between p-2 pb-0">
                      <div className="flex items-center gap-1.5">
                        {/* Priority badge */}
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium border ${priorityCfg.badge}`}>
                          <span className={`w-1 h-1 rounded-full ${priorityCfg.dot}`} />
                          {priorityCfg.label}
                        </span>
                        {/* Status badge */}
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium border ${statusCfg.cls}`}>
                          {statusCfg.label}
                        </span>
                      </div>
                      {/* Hover check icon */}
                      <button
                        onClick={(e) => handleToggleDone(task, e)}
                        className={`opacity-0 group-hover:opacity-100 transition-opacity duration-150 p-0.5 rounded ${
                          isDone ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                        title={isDone ? 'Reopen task' : 'Mark as done'}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </button>
                    </div>

                    {/* Title row */}
                    <div className="relative p-2">
                      {/* Hover circle checkbox */}
                      <button
                        onClick={(e) => handleToggleDone(task, e)}
                        className={`absolute left-0 top-0.5 w-5 h-5 rounded-full border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-150 ${
                          isDone
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                            : 'border-zinc-600 text-zinc-500 hover:border-zinc-400'
                        }`}
                        title={isDone ? 'Reopen task' : 'Mark as done'}
                      >
                        {isDone && (
                          <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>

                      <p className={`font-medium text-sm text-zinc-100 leading-tight group-hover:pl-5 transition-all duration-150 ${
                        isDone ? 'line-through opacity-70' : ''
                      }`}>
                        {task.title}
                      </p>

                      {task.description && (
                        <p className="text-xs text-zinc-500 mt-1 leading-relaxed line-clamp-2">{task.description}</p>
                      )}

                      {/* Bottom row: avatars + due date */}
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center -space-x-1">
                          {assignedMembers.slice(0, 5).map(m => (
                            <span
                              key={m.id}
                              className="w-5 h-5 rounded-full bg-zinc-700 ring-1 ring-zinc-800 flex items-center justify-center text-[8px] text-zinc-300 font-medium"
                              title={m.name}
                            >
                              {m.name.charAt(0)}
                            </span>
                          ))}
                          {assignedMembers.length > 5 && (
                            <span className="text-[9px] text-zinc-600 pl-1.5">+{assignedMembers.length - 5}</span>
                          )}
                          {assignedMembers.length === 0 && (
                            <span className="text-[10px] text-zinc-700">Unassigned</span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-600">Due {fmtDate(task.dueDate)}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Task Detail Slide-in Panel */}
      <AnimatePresence>
        {activeTask && (
          <>
            {/* Backdrop */}
            <motion.div
              className="fixed inset-0 z-40 bg-black/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => onTaskSelect(null)}
            />

            {/* Panel */}
            <motion.div
              className="fixed inset-y-0 right-0 w-96 bg-zinc-900 border-l border-zinc-700/50 shadow-2xl z-50 flex flex-col"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            >
              {/* Panel header */}
              <div className="flex-shrink-0 p-5 border-b border-zinc-700/50 flex items-start justify-between gap-3">
                <h2 className="text-base font-semibold text-zinc-100 leading-snug">{activeTask.title}</h2>
                <button
                  onClick={() => onTaskSelect(null)}
                  className="text-zinc-400 hover:text-zinc-300 transition-colors p-1 hover:bg-zinc-800/50 rounded-lg flex-shrink-0 mt-0.5"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Panel body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5" style={{ scrollbarWidth: 'none' }}>

                {/* Description */}
                {activeTask.description && (
                  <div>
                    <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Description</p>
                    <p className="text-xs text-zinc-400 leading-relaxed">{activeTask.description}</p>
                  </div>
                )}

                {/* Meta grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-lg p-3">
                    <p className="text-[10px] text-zinc-600 mb-1">Status</p>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_CONFIG[activeTask.status].cls}`}>
                      {STATUS_CONFIG[activeTask.status].label}
                    </span>
                  </div>
                  <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-lg p-3">
                    <p className="text-[10px] text-zinc-600 mb-1">Priority</p>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${PRIORITY_CONFIG[activeTask.priority].badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${PRIORITY_CONFIG[activeTask.priority].dot}`} />
                      {PRIORITY_CONFIG[activeTask.priority].label}
                    </span>
                  </div>
                  <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-lg p-3">
                    <p className="text-[10px] text-zinc-600 mb-1">Due Date</p>
                    <p className="text-xs text-zinc-300 font-medium">{fmtDate(activeTask.dueDate)}</p>
                  </div>
                  <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-lg p-3">
                    <p className="text-[10px] text-zinc-600 mb-1">Team</p>
                    <p className="text-xs text-zinc-300 font-medium truncate">{team.teamName}</p>
                  </div>
                </div>

                {/* Assigned members */}
                {activeTask.assignedTo.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                      Assigned Members
                    </p>
                    <div className="space-y-2">
                      {activeTask.assignedTo.map(id => {
                        const m = memberById[id];
                        if (!m) return null;
                        return (
                          <div key={id} className="flex items-center gap-2.5 px-2.5 py-2 bg-zinc-800/40 border border-zinc-700/30 rounded-lg">
                            <span className="w-7 h-7 rounded-full bg-zinc-700 flex items-center justify-center text-xs text-zinc-300 font-medium flex-shrink-0">
                              {m.name.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-zinc-200 truncate">{m.name}</p>
                              <p className="text-[10px] text-zinc-500 truncate">{m.email}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Panel footer */}
              <div className="flex-shrink-0 p-4 border-t border-zinc-700/50">
                <motion.button
                  onClick={(e) => handleToggleDone(activeTask, e)}
                  className={`w-full py-2.5 rounded-lg text-sm font-medium transition-all duration-200 border ${
                    activeTask.status === 'done'
                      ? 'bg-zinc-700/50 hover:bg-zinc-700/70 text-zinc-300 border-zinc-600/50'
                      : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border-emerald-500/30'
                  }`}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                >
                  {activeTask.status === 'done' ? 'Reopen Task' : 'Mark as Done'}
                </motion.button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Create Task Modal */}
      <CreateTeamTaskModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        defaultTeamId={teamId}
      />
    </div>
  );
}
