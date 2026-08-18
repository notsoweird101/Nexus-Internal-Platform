import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDoc, getDocs,
  query, where, orderBy, onSnapshot, serverTimestamp,
  Timestamp, Unsubscribe, arrayUnion, writeBatch,
} from 'firebase/firestore';
import { db } from '../../utils/init-firebase';
import {
  TeamTask, CreateTeamTaskData,
  TeamTaskComment, CreateTeamTaskCommentData,
  TeamTaskCompletion, TeamTaskAssignment,
} from '../_types/team.types';
import enhancedBoardService from '../../boards/_services/boardService';

const COL = 'team-tasks';

export class TeamTaskService {

  // ── Tasks CRUD ─────────────────────────────────────────────────────────────

  static async create(data: CreateTeamTaskData, createdBy: string): Promise<string> {
    const now = new Date();

    const assignmentHistory: TeamTaskAssignment[] = (data.assignedTo ?? []).map(userId => ({
      userId,
      assignedAt: now,
      assignedBy: createdBy,
    }));

    // Resolve boardId: use data.boardId if present, else fetch from team document
    let boardId: string | undefined = data.boardId;
    if (!boardId) {
      const teamSnap = await getDoc(doc(db, 'teams', data.teamId));
      boardId = teamSnap.data()?.boardId as string | undefined;
    }

    // Resolve listId: find the "To Do" list (position 0) in the team's default board
    let listId: string | undefined;
    if (boardId) {
      const listsSnap = await getDocs(collection(db, 'boards', boardId, 'lists'));
      const todoList = listsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }) as Record<string, any>)
        .filter(l => !l['archived'])
        .sort((a, b) => ((a['position'] ?? 0) as number) - ((b['position'] ?? 0) as number))[0];
      listId = todoList?.['id'] as string | undefined;
    }

    // Create a real board task so it works natively in the board (completable, movable, etc.)
    let boardTaskId: string | undefined;
    if (boardId && listId) {
      try {
        const boardTaskData: Record<string, any> = {
          listId,
          title: data.title.trim(),
          description: data.description?.trim() || '',
          assignedTo: data.assignedTo ?? [],
          priority: data.priority ?? 'medium',
          tags: data.tags ?? [],
          links: data.links ?? [],
          position: 0,
        };
        if (data.dueDate) {
          const d = typeof (data.dueDate as any).toDate === 'function'
            ? (data.dueDate as any).toDate()
            : new Date(data.dueDate as any);
          if (!isNaN(d.getTime())) boardTaskData.dueDate = d;
        }
        boardTaskId = await enhancedBoardService.createTask(boardId, boardTaskData as any, createdBy);
      } catch (err) {
        console.error('[TeamTaskService] board task creation failed:', err);
      }
    }

    const clean = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined)
    );

    const ref = await addDoc(collection(db, COL), {
      ...clean,
      status: data.status ?? 'todo',
      priority: data.priority ?? 'medium',
      assignedTo: data.assignedTo ?? [],
      assignedToTeam: data.assignedToTeam ?? false,
      tags: data.tags ?? [],
      links: data.links ?? [],
      attachments: [],
      completions: [],
      isFullyCompleted: false,
      statusHistory: [],
      assignmentHistory,
      createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(boardId ? { boardId } : {}),
      ...(listId ? { listId, position: 0 } : {}),
      ...(boardTaskId ? { boardTaskId } : {}),
    });

    return ref.id;
  }

  static async update(
    taskId: string,
    updates: Partial<Omit<TeamTask, 'id' | 'teamId' | 'createdAt' | 'createdBy'>>,
  ): Promise<void> {
    const snap = await getDoc(doc(db, COL, taskId));
    const current = snap.data() as TeamTask | undefined;

    await updateDoc(doc(db, COL, taskId), { ...updates, updatedAt: serverTimestamp() });

    if (current?.boardId && current?.boardTaskId) {
      try {
        const TEAM_TO_BOARD: (keyof typeof updates)[] = ['title', 'description', 'assignedTo', 'priority', 'dueDate', 'tags', 'links', 'listId'];
        const boardUpdates: Record<string, any> = {};
        for (const f of TEAM_TO_BOARD) {
          if (updates[f] !== undefined) boardUpdates[f as string] = updates[f];
        }
        if (updates.status !== undefined) {
          boardUpdates.status = updates.status === 'in_progress' ? 'in-progress' : updates.status;
        }
        if (Object.keys(boardUpdates).length > 0) {
          await updateDoc(
            doc(db, 'boards', current.boardId, 'tasks', current.boardTaskId),
            { ...boardUpdates, updatedAt: serverTimestamp() },
          );
        }
      } catch (err) {
        console.error('[TeamTaskService] board task update sync failed:', err);
      }
    }
  }

  static async remove(taskId: string): Promise<void> {
    const snap = await getDoc(doc(db, COL, taskId));
    const task = snap.data() as TeamTask | undefined;

    await deleteDoc(doc(db, COL, taskId));

    if (task?.boardId && task?.boardTaskId) {
      try {
        await deleteDoc(doc(db, 'boards', task.boardId, 'tasks', task.boardTaskId));
      } catch (err) {
        console.error('[TeamTaskService] board task deletion sync failed:', err);
      }
    }
  }

  static async deleteByTeam(teamId: string): Promise<void> {
    const snap = await getDocs(query(collection(db, COL), where('teamId', '==', teamId)));
    if (snap.empty) return;
    // Firestore batch limit is 500
    const chunks: typeof snap.docs[] = [];
    for (let i = 0; i < snap.docs.length; i += 500) chunks.push(snap.docs.slice(i, i + 500));
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      chunk.forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // ── Real-time subscriptions ────────────────────────────────────────────────

  static subscribeToTeamTasks(teamId: string, cb: (tasks: TeamTask[]) => void): Unsubscribe {
    const q = query(collection(db, COL), where('teamId', '==', teamId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as TeamTask))));
  }

  static subscribeToAllTeamTasks(cb: (tasks: TeamTask[]) => void): Unsubscribe {
    const q = query(collection(db, COL), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as TeamTask))));
  }

  static subscribeToMemberTasks(teamId: string, memberId: string, cb: (tasks: TeamTask[]) => void): Unsubscribe {
    const q = query(
      collection(db, COL),
      where('teamId', '==', teamId),
      where('assignedTo', 'array-contains', memberId),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as TeamTask))));
  }

  // ── Completion tracking (mirrors boards pattern) ───────────────────────────

  static async markComplete(taskId: string, userId: string): Promise<void> {
    const ref = doc(db, COL, taskId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const completions: TeamTaskCompletion[] = data.completions ?? [];
    if (completions.some(c => c.userId === userId)) return; // already done

    const now = new Date();
    const completion: TeamTaskCompletion = { userId, completedAt: now };
    const updatedCompletions = [...completions, completion];
    const assignedTo: string[] = data.assignedTo ?? [];
    const isFullyCompleted = assignedTo.length > 0
      && assignedTo.every(id => updatedCompletions.some(c => c.userId === id));

    const updatePayload: Record<string, any> = {
      completions: updatedCompletions,
      isFullyCompleted,
      updatedAt: serverTimestamp(),
    };

    if (isFullyCompleted) {
      updatePayload.status = 'done';
      updatePayload.fullyCompletedAt = serverTimestamp();
      const createdAt = data.createdAt?.toDate?.();
      if (createdAt) {
        updatePayload.cycleTimeDays = Math.ceil((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
      }
      updatePayload.statusHistory = [
        ...(data.statusHistory ?? []),
        { fromStatus: data.status, toStatus: 'done', changedAt: now, changedBy: userId },
      ];
    }

    await updateDoc(ref, updatePayload);

    // Mirror completion to the linked board task so it shows as done there too
    if (data.boardId && data.boardTaskId) {
      try {
        await enhancedBoardService.completeTaskByUser(data.boardId, data.boardTaskId, { taskId: data.boardTaskId, userId });
      } catch (err) {
        console.error('Failed to mirror task completion to board:', err);
      }
    }
  }

  static async unmarkComplete(taskId: string, userId: string): Promise<void> {
    const ref = doc(db, COL, taskId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const completions: TeamTaskCompletion[] = data.completions ?? [];
    const updatedCompletions = completions.filter(c => c.userId !== userId);

    await updateDoc(ref, {
      completions: updatedCompletions,
      isFullyCompleted: false,
      // Revert status if it was marked done
      ...(data.status === 'done' ? { status: 'in_progress' } : {}),
      updatedAt: serverTimestamp(),
    });

    // Mirror un-completion to the linked board task
    if (data.boardId && data.boardTaskId) {
      try {
        await enhancedBoardService.uncompleteTaskByUser(data.boardId, data.boardTaskId, userId);
      } catch (err) {
        console.error('Failed to mirror task un-completion to board:', err);
      }
    }
  }

  // ── Comments (subcollection: team-tasks/{taskId}/comments) ────────────────

  static async addComment(
    taskId: string,
    teamId: string,
    data: CreateTeamTaskCommentData,
  ): Promise<string> {
    const commentsRef = collection(db, COL, taskId, 'comments');
    const ref = await addDoc(commentsRef, {
      taskId,
      teamId,
      content: data.content.trim(),
      authorId: data.authorId,
      authorName: data.authorName,
      authorType: data.authorType,
      authorProfileImage: data.authorProfileImage ?? null,
      mentions: data.mentions ?? [],
      attachments: [],
      replyTo: data.replyTo ?? null,
      isEdited: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  static async updateComment(commentId: string, taskId: string, content: string): Promise<void> {
    await updateDoc(doc(db, COL, taskId, 'comments', commentId), {
      content,
      isEdited: true,
      editedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  static async deleteComment(commentId: string, taskId: string): Promise<void> {
    await deleteDoc(doc(db, COL, taskId, 'comments', commentId));
  }

  static subscribeToComments(
    taskId: string,
    cb: (comments: TeamTaskComment[]) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, COL, taskId, 'comments'),
      orderBy('createdAt', 'asc'),
    );
    return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as TeamTaskComment))));
  }
}
