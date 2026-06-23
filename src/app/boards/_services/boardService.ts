// /boards/_services/boardService.ts - COMPLETE CACHE-INTEGRATED VERSION
/**
 * PURPOSE: Cache-first Firebase service with minimal reads and real-time subscriptions
 * OPTIMIZATIONS: IndexedDB cache integration, smart invalidation, minimal logging
 * ARCHITECTURE: Direct cache updates from listeners, efficient change detection
 */

import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch,
  Timestamp,
  onSnapshot,
  Unsubscribe,
  limit,
  arrayUnion,
  arrayRemove,
  increment,
  startAfter,
  runTransaction,
  DocumentSnapshot
} from 'firebase/firestore';
import { ref, deleteObject, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../utils/init-firebase';
import { getCacheWithFallback, setCache, invalidateCache, getCache } from '../../utils/cacheManager';
import { 
  toDate, 
  getTimestamp, 
  prepareForFirestore, 
  convertDatesInArray,
  createDateSorter,
  type DateLike 
} from '../_utils/timestampUtils';
import { 
  Board, 
  BoardList, 
  BoardTask,
  CreateBoardData, 
  UpdateBoardData,
  CreateListData,
  CreateTaskData,
  DEFAULT_LISTS,
  DEFAULT_BOARD_SETTINGS,
  BatchTaskUpdate,
  BatchListUpdate,
  TaskCompletion,
  TaskStatusChange,
  TaskAssignment,
  TaskCompletionData,
  BoardAnalytics,
  TaskCompletionStatus,
  TaskAttachment,
  LinkPreview,
  TaskSortType,
  CreateCommentData,
  TaskComment,
  UpdateCommentData
} from '../_types/board.types';
import { extractMultipleLinkPreviews } from './linkPreviewService';

interface FileUpload {
  file: File;
  id: string;
  name: string;
  size: string;
  uploading: boolean;
  progress: number;
  url?: string;
  error?: string;
}

class EnhancedBoardService {
  private db = db;
  private readonly BOARDS_COLLECTION = 'boards';

  // ========================================================================
  // ✅ UTILITY METHODS
  // ========================================================================

  private calculateDaysBetween(startDate: DateLike, endDate: DateLike): number {
    if (!startDate || !endDate) return 0;
    
    const start = toDate(startDate);
    const end = toDate(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  private calculateProductivityScore(assigned: number, completed: number): number {
    if (assigned === 0) return 100;
    return Math.round((completed / assigned) * 100);
  }

  convertTimestamps<T extends Record<string, any>>(data: T): T {
    const converted = { ...data } as { [K in keyof T]: T[K] };
    const timestampFields: (keyof T)[] = [
      'createdAt', 'updatedAt', 'archivedAt', 'dueDate', 'completedAt', 
      'changedAt', 'startedAt', 'fullyCompletedAt', 'firstCompletedAt'
    ];

    timestampFields.forEach(field => {
      const fieldValue = converted[field];
      if (fieldValue) {
        try {
          (converted as any)[field] = toDate(fieldValue as DateLike);
        } catch (error) {
          console.warn(`Failed to convert timestamp for field ${String(field)}:`, error);
        }
      }
    });

    // Handle nested arrays with timestamps
    if ('completions' in converted && Array.isArray(converted.completions)) {
      (converted as any).completions = converted.completions.map((completion: any) => ({
        ...completion,
        completedAt: completion.completedAt ? toDate(completion.completedAt) : completion.completedAt
      }));
    }

    if ('statusHistory' in converted && Array.isArray(converted.statusHistory)) {
      (converted as any).statusHistory = converted.statusHistory.map((change: any) => ({
        ...change,
        changedAt: change.changedAt ? toDate(change.changedAt) : change.changedAt
      }));
    }

    if ('assignmentHistory' in converted && Array.isArray(converted.assignmentHistory)) {
      (converted as any).assignmentHistory = converted.assignmentHistory.map((assignment: any) => ({
        ...assignment,
        assignedAt: assignment.assignedAt ? toDate(assignment.assignedAt) : assignment.assignedAt,
        startedAt: assignment.startedAt ? toDate(assignment.startedAt) : assignment.startedAt
      }));
    }

    return converted;
  }

  private getServerTimestamp() {
    return serverTimestamp();
  }

  private validateData(data: any, requiredFields: string[]): void {
    for (const field of requiredFields) {
      if (!data[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
  }

  private async syncToTeamTask(boardTaskId: string, teamUpdates: Record<string, any>): Promise<void> {
    try {
      const snap = await getDocs(query(collection(db, 'team-tasks'), where('boardTaskId', '==', boardTaskId)));
      if (snap.empty) return;
      await updateDoc(snap.docs[0].ref, { ...teamUpdates, updatedAt: this.getServerTimestamp() });
    } catch (err) {
      console.error('[BoardService] team task sync failed:', err);
    }
  }

  private async deleteLinkedTeamTask(boardTaskId: string): Promise<void> {
    try {
      const snap = await getDocs(query(collection(db, 'team-tasks'), where('boardTaskId', '==', boardTaskId)));
      if (!snap.empty) await deleteDoc(snap.docs[0].ref);
    } catch (err) {
      console.error('[BoardService] team task deletion sync failed:', err);
    }
  }

  private cleanFirestoreData(data: Record<string, any>): Record<string, any> {
    const cleaned: Record<string, any> = {};
    
    const requiredArrayFields = [
      'assignedTo', 'tags', 'links', 'linkPreviews', 'attachments', 
      'completions', 'statusHistory', 'assignmentHistory'
    ];
    
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          cleaned[key] = value.filter(item => item !== undefined && item !== null);
        } else if (value && typeof value === 'object' && value.constructor === Object) {
          const cleanedNested = this.cleanFirestoreData(value);
          if (Object.keys(cleanedNested).length > 0) {
            cleaned[key] = cleanedNested;
          }
        } else {
          cleaned[key] = value;
        }
      }
    }
    
    requiredArrayFields.forEach(field => {
      if (!(field in cleaned)) {
        cleaned[field] = [];
      } else if (!Array.isArray(cleaned[field])) {
        cleaned[field] = [];
      }
    });
    
    if (!('description' in cleaned) || typeof cleaned.description !== 'string') {
      cleaned.description = '';
    }
    
    return cleaned;
  }

  private isFirebaseStorageUrl(url: string): boolean {
    if (!url || typeof url !== 'string') return false;
    return url.includes('firebasestorage.googleapis.com') || 
           url.includes('firebase') ||
           url.startsWith('gs://');
  }

  private extractStoragePath(url: string): string | null {
    try {
      if (!url || typeof url !== 'string') return null;
      
      if (url.includes('firebasestorage.googleapis.com/v0/b/')) {
        const match = url.match(/\/o\/([^?]+)/);
        if (match && match[1]) {
          return decodeURIComponent(match[1]);
        }
      }
      
      if (url.startsWith('gs://')) {
        const match = url.match(/gs:\/\/[^\/]+\/(.+)/);
        if (match && match[1]) {
          return match[1];
        }
      }
      
      return null;
    } catch (error) {
      return null;
    }
  }

  private async deleteStorageFile(url: string): Promise<boolean> {
    try {
      if (!this.isFirebaseStorageUrl(url)) return false;
      
      const filePath = this.extractStoragePath(url);
      if (!filePath) return false;
      
      const fileRef = ref(storage, filePath);
      await deleteObject(fileRef);
      
      return true;
    } catch (error: any) {
      if (error.code === 'storage/object-not-found') {
        return true;
      }
      return false;
    }
  }

  private async getUserData(userId: string): Promise<any> {
    try {
      const cachedUsers = await getCache('invitedUsers');
      
      if (cachedUsers && cachedUsers[userId]) {
        return cachedUsers[userId];
      }
      
      return {
        name: 'Unknown User',
        type: 'USER'
      };
    } catch (error) {
      return {
        name: 'Unknown User',
        type: 'USER'
      };
    }
  }

  private removeUndefinedValues(obj: any): any {
    if (obj === null || obj === undefined) {
      return null;
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.removeUndefinedValues(item)).filter(item => item !== undefined);
    }
    
    if (typeof obj === 'object') {
      const cleaned: any = {};
      
      for (const [key, value] of Object.entries(obj)) {
        if (value !== undefined) {
          const cleanedValue = this.removeUndefinedValues(value);
          if (cleanedValue !== undefined) {
            cleaned[key] = cleanedValue;
          }
        }
      }
      
      return cleaned;
    }
    
    return obj;
  }

  private convertSingleTimestamp(timestamp: any): Date {
    if (!timestamp) return new Date();
    
    if (timestamp instanceof Date) {
      return timestamp;
    }
    
    if (timestamp && typeof timestamp === 'object' && timestamp.toDate) {
      return timestamp.toDate();
    }
    
    if (timestamp && typeof timestamp === 'object' && timestamp.seconds) {
      return new Date(timestamp.seconds * 1000);
    }
    
    return new Date(timestamp);
  }

  // ========================================================================
  // ✅ CACHE-FIRST DATA FETCHING
  // ========================================================================

  // ✅ CACHE-FIRST: Board loading
  async getBoardById(boardId: string, options?: { source?: 'cache' | 'server' | 'default' }): Promise<Board | null> {
    const cacheKey = `board:${boardId}`;
    
    // Try cache first if not explicitly asking for server
    if (options?.source !== 'server') {
      const cached = await getCacheWithFallback(cacheKey, () => this.fetchBoardFromServer(boardId));
      if (cached || options?.source === 'cache') {
        return cached;
      }
    }
    
    // Direct server fetch if cache-first failed or explicitly requested
    return this.fetchBoardFromServer(boardId);
  }

private async fetchBoardFromServer(boardId: string): Promise<Board | null> {
  try {
    console.log('📡 FIREBASE: Fetching board from server');
    const docRef = doc(this.db, 'boards', boardId);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      return null;
    }
    
    const boardData = this.convertTimestamps({ 
      id: docSnap.id, 
      ...docSnap.data() 
    } as Board);
    
    // ✅ FIX: Define cacheKey here
    const cacheKey = `board:${boardId}`;
    
    // Cache with longer TTL for boards (20 minutes)
    await setCache(cacheKey, boardData, 20 * 60 * 1000);
    
    return boardData;
  } catch (error) {
    console.error('❌ Error fetching board:', error);
    throw error;
  }
}


  // ✅ CACHE-FIRST: Lists loading
  async getBoardLists(boardId: string, options?: { source?: 'cache' | 'server' | 'default' }): Promise<BoardList[]> {
    const cacheKey = `lists:${boardId}`;
    
    if (options?.source !== 'server') {
      const cached = await getCacheWithFallback(cacheKey, () => this.fetchListsFromServer(boardId));
      if (cached || options?.source === 'cache') {
        return cached || [];
      }
    }
    
    return this.fetchListsFromServer(boardId);
  }

private async fetchListsFromServer(boardId: string): Promise<BoardList[]> {
  try {
    console.log('📡 FIREBASE: Fetching lists from server');
    const q = query(
      collection(db, this.BOARDS_COLLECTION, boardId, 'lists'),
      where('archived', '==', false),
      orderBy('position', 'asc')
    );
    
    const snapshot = await getDocs(q);
    
    const lists = snapshot.docs.map(doc => {
      const data = doc.data();
      return this.convertTimestamps({
        id: doc.id,
        ...data
      });
    }) as BoardList[];
    
    const sortedLists = lists.sort((a, b) => (a.position || 0) - (b.position || 0));
    
    // ✅ FIX: Define cacheKey here
    const cacheKey = `lists:${boardId}`;
    
    // Cache with 15 minutes TTL
    await setCache(cacheKey, sortedLists, 15 * 60 * 1000);
    
    return sortedLists;
  } catch (error) {
    console.error('❌ Error fetching lists:', error);
    throw new Error('Failed to fetch lists');
  }
}

// In boardService.ts - Update getFilteredListTasks method
async getFilteredListTasks(
  boardId: string, 
  listId: string, 
  options: {
    userId?: string;
    permissions: { canViewAll: boolean; canViewOwn: boolean };
    limit?: number;
    startAfter?: DocumentSnapshot;
  } = { permissions: { canViewAll: false, canViewOwn: false }, limit: 10 }
): Promise<{
  tasks: BoardTask[];
  lastDocument: DocumentSnapshot | null;
  hasMore: boolean; 
}> {
  const cacheKey = `filtered-tasks:${boardId}:${listId}:${options.userId}:${options.limit}`;
  
  return getCacheWithFallback(cacheKey, async () => {
    console.log('📡 FIREBASE: Fetching filtered tasks for list:', listId.slice(-4));
    
    // ✅ ALWAYS allow basic board access for members
    const board = await this.getBoardById(boardId);
    if (!board) {
      throw new Error('Board not found or access denied');
    }
    
    // Base query
    let q = query(
      collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
      where('listId', '==', listId)
    );

    // ✅ SERVER-SIDE FILTERING - Fixed logic
    if (!options.permissions.canViewAll) {
      if (options.permissions.canViewOwn && options.userId) {
        q = query(q, where('assignedTo', 'array-contains', options.userId));
        console.log('🔒 FIREBASE: Applying canViewOwn filter for:', options.userId.slice(-4));
      } else {
        // Return empty result but don't fail the whole board load
        console.log('🚫 FIREBASE: No task viewing permissions, returning empty');
        return { tasks: [], lastDocument: null, hasMore: false };
      }
    }

    // Add ordering and pagination
    q = query(q, orderBy('position', 'asc'), limit(options.limit || 10));

    // Cursor-based pagination
    if (options.startAfter) {
      q = query(q, startAfter(options.startAfter));
    }

    try {
      const snapshot = await getDocs(q);
      
      const tasks = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data,
          assignedTo: data.assignedTo || [],
          tags: data.tags || [],
          links: data.links || [],
          linkPreviews: data.linkPreviews || [],
          attachments: data.attachments || [],
          completions: data.completions || [],
          statusHistory: data.statusHistory || [],
          assignmentHistory: data.assignmentHistory || [],
          isFullyCompleted: data.isFullyCompleted || false
        });
      }) as BoardTask[];

      const lastDocument = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
      const hasMore = snapshot.docs.length === (options.limit || 10);

      // Shorter cache for filtered results (2 minutes)
      await setCache(cacheKey, { tasks, lastDocument, hasMore }, 2 * 60 * 1000);
      
      console.log('✅ FIREBASE: Filtered tasks fetched:', tasks.length, 'hasMore:', hasMore);
      return { tasks, lastDocument, hasMore };
      
    } catch (queryError) {
      console.warn('⚠️ FIREBASE: Query failed, returning empty result:', queryError);
      return { tasks: [], lastDocument: null, hasMore: false };
    }
  });
}

subscribeToFilteredListTasks(
  boardId: string,
  listId: string,
  userId: string,
  permissions: { canViewAll: boolean; canViewOwn: boolean },
  callback: (tasks: BoardTask[]) => void
): () => void {
  console.log('🔔 SERVICE: Setting up filtered task subscription for listId:', listId.slice(-4));

  try {
    // Base query
    let q = query(
      collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
      where('listId', '==', listId)
    );

    // ✅ SERVER-SIDE FILTERING for real-time
    if (!permissions.canViewAll) {
      if (permissions.canViewOwn && userId) {
        q = query(q, where('assignedTo', 'array-contains', userId));
        console.log('🔒 SERVICE: Real-time canViewOwn filter for:', userId.slice(-4));
      } else {
        console.log('🚫 SERVICE: No real-time permissions, returning empty');
        callback([]);
        return () => {}; // Return empty unsubscribe
      }
    }

    // Order by position
    q = query(q, orderBy('position', 'asc'));

    // ✅ REAL-TIME SUBSCRIPTION with filtering
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tasks = snapshot.docs.map(doc => {
          const data = doc.data();
          return this.convertTimestamps({
            id: doc.id,
            ...data,
            assignedTo: data.assignedTo || [],
            tags: data.tags || [],
            links: data.links || [],
            linkPreviews: data.linkPreviews || [],
            attachments: data.attachments || [],
            completions: data.completions || [],
            statusHistory: data.statusHistory || [],
            assignmentHistory: data.assignmentHistory || [],
            isFullyCompleted: data.isFullyCompleted || false
          });
        }) as BoardTask[];

        console.log('🔔 SERVICE: Filtered real-time update for:', listId.slice(-4), 'tasks:', tasks.length);
        callback(tasks);
      },
      (error) => {
        console.error('❌ SERVICE: Filtered subscription error:', error);
        callback([]); // Return empty on error
      }
    );

    console.log('✅ SERVICE: Filtered subscription established');
    return unsubscribe;

  } catch (error) {
    console.error('❌ SERVICE: Error setting up filtered subscription:', error);
    callback([]);
    return () => {};
  }
}


  // ✅ CACHE-FIRST: Tasks loading
  async getListTasks(boardId: string, listId: string): Promise<BoardTask[]> {
    const cacheKey = `tasks:${boardId}:${listId}`;
    
    return getCacheWithFallback(cacheKey, async () => {
      console.log('📡 FIREBASE: Fetching tasks for list:', listId.slice(-4));
      const q = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
        where('listId', '==', listId),
        orderBy('position', 'asc')
      );
      
      const snapshot = await getDocs(q);
      
      const tasks = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data,
          assignedTo: data.assignedTo || [],
          tags: data.tags || [],
          links: data.links || [],
          linkPreviews: data.linkPreviews || [],
          attachments: data.attachments || [],
          completions: data.completions || [],
          statusHistory: data.statusHistory || [],
          assignmentHistory: data.assignmentHistory || [],
          isFullyCompleted: data.isFullyCompleted || false
        });
      }) as BoardTask[];
      
      // Cache with shorter TTL for tasks (5 minutes)
      await setCache(cacheKey, tasks, 5 * 60 * 1000);
      
      return tasks;
    });
  }

  // ========================================================================
  // ✅ REAL-TIME SUBSCRIPTIONS WITH CACHE UPDATES
  // ========================================================================

  subscribeToBoardChanges(boardId: string, callback: (board: Board) => void): Unsubscribe {
    console.log('🔔 SERVICE: Setting up board subscription for:', boardId.slice(-4));
    
    const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
    
    return onSnapshot(boardRef, (snapshot) => {
      if (snapshot.exists()) {
        const boardData = snapshot.data();
        const board = this.convertTimestamps({
          id: snapshot.id,
          ...boardData
        }) as Board;
        
        // Update cache with real-time data
        setCache(`board:${boardId}`, board, 20 * 60 * 1000);
        
        callback(board);
      }
    }, (error) => {
      console.error('❌ Board subscription error:', error);
    });
  }

  subscribeToBoardLists(boardId: string, callback: (lists: BoardList[]) => void): Unsubscribe {
    console.log('🔔 SERVICE: Setting up lists subscription for:', boardId.slice(-4));
    
    const q = query(
      collection(db, this.BOARDS_COLLECTION, boardId, 'lists'),
      where('archived', '==', false),
      orderBy('position', 'asc')
    );

    return onSnapshot(q, (snapshot) => {
      const lists = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as BoardList[];

      // Update cache with real-time data
      setCache(`lists:${boardId}`, lists, 15 * 60 * 1000);

      callback(lists);
    }, (error) => {
      console.error('❌ Lists subscription error:', error);
    });
  }

  subscribeToListTasks(boardId: string, listId: string, callback: (tasks: BoardTask[]) => void): Unsubscribe {
    console.log('🔔 SERVICE: Setting up task subscription for listId:', listId);
    
    // Query by listId field in tasks collection
    const tasksQuery = query(
      collection(db, 'boards', boardId, 'tasks'),
      where('listId', '==', listId),
      orderBy('position')
    );
    
    return onSnapshot(tasksQuery, (snapshot) => {
      const tasks = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data,
          listId: listId, // Ensure correct listId
          assignedTo: data.assignedTo || [],
          tags: data.tags || [],
          links: data.links || [],
          linkPreviews: data.linkPreviews || [],
          attachments: data.attachments || [],
          completions: data.completions || [],
          statusHistory: data.statusHistory || [],
          assignmentHistory: data.assignmentHistory || [],
          isFullyCompleted: data.isFullyCompleted || false
        });
      }) as BoardTask[];
      
      console.log('🔔 SERVICE: Task subscription callback for listId:', listId, 'tasks:', tasks.length);
      
      // Update cache with real-time data
      setCache(`tasks:${boardId}:${listId}`, tasks, 5 * 60 * 1000);
      
      callback(tasks);
    }, (error) => {
      console.error('❌ Task subscription error for list:', listId, error);
    });
  }

  subscribeToTaskComments(boardId: string, taskId: string, callback: (comments: TaskComment[]) => void): Unsubscribe {
    const q = query(
      collection(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId, 'comments'),
      orderBy('createdAt', 'asc')
    );

    return onSnapshot(q, (snapshot) => {
      const comments = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as TaskComment[];

      callback(comments);
    }, (error) => {
      console.error('❌ Comments subscription error:', error);
    });
  }

  subscribeToUserBoards(userId: string, callback: (boards: Board[]) => void): Unsubscribe {
    const q = query(
      collection(db, this.BOARDS_COLLECTION),
      where('members', 'array-contains', userId),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(q, (snapshot) => {
      const boards = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as Board[];

      const activeBoards = boards.filter(board => !board.archivedAt);
      callback(activeBoards);
    }, (error) => {
      console.error('❌ User boards subscription error:', error);
    });
  }

  // ========================================================================
  // ✅ BOARD OPERATIONS WITH CACHE INVALIDATION
  // ========================================================================

  async createBoard(data: CreateBoardData): Promise<string> {
    this.validateData(data, ['name', 'members', 'createdBy']);

    try {
      // Step 1: Create the board document first so it exists in Firestore before
      // subcollection writes. Security rules for lists/tasks call isBoardMember()
      // which does a get(board) — if the board is in the same batch it won't be
      // visible yet (rules see pre-batch state), causing a permissions error.
      const boardRef = doc(collection(db, this.BOARDS_COLLECTION));
      const boardData = {
        ...data,
        isDefault: data.isDefault ?? false,
        settings: { ...DEFAULT_BOARD_SETTINGS, ...data.settings },
        createdAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp()
      };

      await setDoc(boardRef, boardData);

      // Step 2: Now that the board exists, batch-create lists and the welcome task.
      // isBoardMember() can now successfully get() the board document.
      const batch = writeBatch(db);
      const listIds: string[] = [];

      DEFAULT_LISTS.forEach((listData) => {
        const listRef = doc(collection(db, this.BOARDS_COLLECTION, boardRef.id, 'lists'));
        listIds.push(listRef.id);

        batch.set(listRef, {
          ...listData,
          boardId: boardRef.id,
          archived: false,
          createdAt: this.getServerTimestamp(),
          updatedAt: this.getServerTimestamp()
        });
      });

      const firstTaskRef = doc(collection(db, this.BOARDS_COLLECTION, boardRef.id, 'tasks'));
      batch.set(firstTaskRef, {
        boardId: boardRef.id,
        listId: listIds[0],
        title: 'Welcome to your new board! 🎉',
        description: 'Edit this task or create new ones to get started.',
        assignedTo: [data.createdBy],
        priority: 'medium',
        status: 'todo',
        position: 0,
        tags: ['welcome'],
        links: [],
        linkPreviews: [],
        attachments: [],
        completions: [],
        isFullyCompleted: false,
        statusHistory: [],
        assignmentHistory: [{
          userId: data.createdBy,
          assignedAt: new Date(),
          assignedBy: data.createdBy
        }],
        createdAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp(),
        createdBy: data.createdBy
      });

      await batch.commit();

      return boardRef.id;
    } catch (error) {
      console.error('❌ Error creating board:', error);
      throw new Error('Failed to create board');
    }
  }

  async updateBoard(boardId: string, updates: UpdateBoardData): Promise<void> {
    try {
      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      await updateDoc(boardRef, {
        ...updates,
        updatedAt: this.getServerTimestamp()
      });
      
      // Invalidate board cache
      await invalidateCache(`board:${boardId}`);
      console.log('🗑️ CACHE: Invalidated board cache');
    } catch (error) {
      console.error('❌ Error updating board:', error);
      throw new Error('Failed to update board');
    }
  }

  async deleteBoard(boardId: string): Promise<void> {
    try {
      const lists = await this.getBoardLists(boardId);
      
      for (const list of lists) {
        await this.deleteListWithCompleteCleanup(boardId, list.id);
      }

      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      await deleteDoc(boardRef);
      
      // Invalidate all related caches
      await Promise.all([
        invalidateCache(`board:${boardId}`),
        invalidateCache(`lists:${boardId}`)
      ]);
      
      console.log('🗑️ CACHE: Invalidated all caches for deleted board');
    } catch (error) {
      console.error('❌ Error deleting board:', error);
      throw error;
    }
  }

  async archiveBoard(boardId: string): Promise<void> {
    try {
      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      await updateDoc(boardRef, {
        archivedAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp()
      });
      
      await invalidateCache(`board:${boardId}`);
    } catch (error) {
      console.error('❌ Error archiving board:', error);
      throw error;
    }
  }

  async addMembersToBoard(boardId: string, newMemberIds: string[]): Promise<void> {
    try {
      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      const boardDoc = await getDoc(boardRef);
      
      if (!boardDoc.exists()) {
        throw new Error('Board not found');
      }

      const currentMembers = boardDoc.data().members || [];
      const updatedMembers = [...new Set([...currentMembers, ...newMemberIds])];

      await updateDoc(boardRef, {
        members: updatedMembers,
        updatedAt: this.getServerTimestamp()
      });

      await invalidateCache(`board:${boardId}`);
    } catch (error) {
      console.error('❌ Error adding members to board:', error);
      throw error;
    }
  }

  async removeMemberFromBoard(boardId: string, memberIdToRemove: string): Promise<void> {
    try {
      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      const boardDoc = await getDoc(boardRef);
      
      if (!boardDoc.exists()) {
        throw new Error('Board not found');
      }

      const currentMembers = boardDoc.data().members || [];
      const updatedMembers = currentMembers.filter((id: string) => id !== memberIdToRemove);

      await updateDoc(boardRef, {
        members: updatedMembers,
        updatedAt: this.getServerTimestamp()
      });

      await invalidateCache(`board:${boardId}`);
    } catch (error) {
      console.error('❌ Error removing member from board:', error);
      throw error;
    }
  }

  async getBoardsForUser(userId: string): Promise<Board[]> {
    try {
      const boardsRef = collection(db, this.BOARDS_COLLECTION);
      const q = query(
        boardsRef,
        where('members', 'array-contains', userId),
        orderBy('createdAt', 'desc')
      );

      const snapshot = await getDocs(q);
      const boards = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as Board[];

      const activeBoards = boards.filter(board => !board.archivedAt);
      
      return activeBoards;
    } catch (error) {
      console.error('❌ Error fetching boards:', error);
      throw new Error('Failed to fetch boards');
    }
  }

  async userHasAccessToBoard(boardId: string, userId: string): Promise<boolean> {
    try {
      const board = await this.getBoardById(boardId);
      return board ? board.members.includes(userId) : false;
    } catch (error) {
      return false;
    }
  }

  // ========================================================================
  // ✅ LIST OPERATIONS WITH CACHE INVALIDATION
  // ========================================================================

  async createList(boardId: string, data: CreateListData): Promise<string> {
    try {
      this.validateData(data, ['name']);
      
      const currentLists = await this.getBoardLists(boardId);
      const maxPosition = currentLists.length > 0 
        ? Math.max(...currentLists.map(l => l.position || 0)) 
        : -1;
      
      const listsRef = collection(db, this.BOARDS_COLLECTION, boardId, 'lists');
      const listData = {
        ...data,
        boardId,
        position: data.position ?? (maxPosition + 1),
        color: data.color ?? '#71717a',
        archived: data.archived ?? false,
        createdAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp()
      };

      const docRef = await addDoc(listsRef, listData);
      
      // Invalidate lists cache
      await invalidateCache(`lists:${boardId}`);
      
      return docRef.id;
    } catch (error) {
      console.error('❌ Error creating list:', error);
      throw new Error(`Failed to create list: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async updateList(boardId: string, listId: string, updates: Partial<BoardList>): Promise<void> {
    try {
      const listRef = doc(db, this.BOARDS_COLLECTION, boardId, 'lists', listId);
      
      const listDoc = await getDoc(listRef);
      if (!listDoc.exists()) {
        throw new Error(`List not found: ${listId}`);
      }
      
      const updateData = {
        ...updates,
        updatedAt: this.getServerTimestamp()
      };
      
      await updateDoc(listRef, updateData);
      
      // Invalidate lists cache
      await invalidateCache(`lists:${boardId}`);
    } catch (error) {
      console.error('❌ Error updating list:', error);
      throw new Error(`Failed to update list: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  // Add these methods to your EnhancedBoardService class

// ✅ MISSING METHOD: copyListWithTasks
async copyListWithTasks(boardId: string, listId: string): Promise<string> {
  try {
    return await runTransaction(this.db, async (transaction) => {
      // Get the original list
      const listRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'lists', listId);
      const listDoc = await transaction.get(listRef);
      
      if (!listDoc.exists()) {
        throw new Error('List not found');
      }
      
      const listData = listDoc.data() as BoardList;
      
      // Create new list
      const newListRef = doc(collection(this.db, this.BOARDS_COLLECTION, boardId, 'lists'));
      transaction.set(newListRef, {
        ...listData,
        name: `${listData.name} (Copy)`,
        createdAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp(),
        position: (listData.position || 0) + 1
      });
      
      // Get all tasks from original list
      const tasksRef = collection(this.db, this.BOARDS_COLLECTION, boardId, 'tasks');
      const tasksQuery = query(tasksRef, where('listId', '==', listId));
      const tasksSnapshot = await getDocs(tasksQuery);
      
      // Copy tasks to new list
      tasksSnapshot.docs.forEach(taskDoc => {
        const taskData = taskDoc.data() as BoardTask;
        const newTaskRef = doc(collection(this.db, this.BOARDS_COLLECTION, boardId, 'tasks'));
        transaction.set(newTaskRef, {
          ...taskData,
          listId: newListRef.id,
          createdAt: this.getServerTimestamp(),
          updatedAt: this.getServerTimestamp()
        });
      });
      
      return newListRef.id;
    });
  } catch (error) {
    console.error('❌ Error copying list:', error);
    throw error;
  } finally {
    // Invalidate caches
    await invalidateCache(`lists:${boardId}`);
  }
}

// ✅ MISSING METHOD: reorderTasksInList
async reorderTasksInList(
  boardId: string, 
  listId: string, 
  sourceIndex: number, 
  destinationIndex: number
): Promise<void> {
  try {
    const tasksRef = collection(this.db, this.BOARDS_COLLECTION, boardId, 'tasks');
    const tasksQuery = query(tasksRef, where('listId', '==', listId), orderBy('position'));
    const querySnapshot = await getDocs(tasksQuery);
    
    const tasks = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    // Reorder tasks array
    const [movedTask] = tasks.splice(sourceIndex, 1);
    tasks.splice(destinationIndex, 0, movedTask);
    
    // Update positions
    const batch = writeBatch(this.db);
    tasks.forEach((task, index) => {
      const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', task.id);
      batch.update(taskRef, { 
        position: index,
        updatedAt: this.getServerTimestamp()
      });
    });
    
    await batch.commit();
    
    // Invalidate cache
    await invalidateCache(`tasks:${boardId}:${listId}`);
    
    console.log('✅ Tasks reordered in list');
  } catch (error) {
    console.error('❌ Error reordering tasks:', error);
    throw error;
  }
}

// ✅ MISSING METHOD: updateTaskStatus
async updateTaskStatus(
  boardId: string, 
  taskId: string, 
  newStatus: 'todo' | 'in-progress' | 'review' | 'done', 
  userId: string
): Promise<void> {
  try {
    const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
    const taskDoc = await getDoc(taskRef);
    
    if (!taskDoc.exists()) {
      throw new Error('Task not found');
    }
    
    const taskData = taskDoc.data() as BoardTask;
    const now = new Date();
    
    // Create status change record
    const statusChange: TaskStatusChange = {
      fromStatus: taskData.status,
      toStatus: newStatus,
      changedAt: now,
      changedBy: userId,
      timeInPreviousStatusDays: taskData.statusHistory.length > 0 
        ? this.calculateDaysBetween(
            taskData.statusHistory[taskData.statusHistory.length - 1].changedAt,
            now
          )
        : this.calculateDaysBetween(toDate(taskData.createdAt), now)
    };
    
    const updateData: any = {
      status: newStatus,
      statusHistory: [...(taskData.statusHistory || []), statusChange],
      updatedAt: this.getServerTimestamp()
    };
    
    // Handle status-specific logic
    if (newStatus === 'in-progress' && !taskData.startedAt) {
      updateData.startedAt = now;
    }
    
    await updateDoc(taskRef, updateData);
    
    // Invalidate cache
    await invalidateCache(`tasks:${boardId}:${taskData.listId}`);
    
    console.log('✅ Task status updated');
  } catch (error) {
    console.error('❌ Error updating task status:', error);
    throw error;
  }
}

// ✅ MISSING METHOD: moveTaskToPosition
async moveTaskToPosition(
  boardId: string, 
  taskId: string, 
  fromListId: string, 
  toListId: string, 
  newPosition: number
): Promise<void> {
  try {
    console.log('🔀 SERVICE: Moving task to position:', {
      taskId: taskId.slice(-4),
      fromList: fromListId.slice(-4),
      toList: toListId.slice(-4),
      position: newPosition
    });

    const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
    
    // Get current task to ensure it exists
    const taskDoc = await getDoc(taskRef);
    if (!taskDoc.exists()) {
      throw new Error('Task not found');
    }

    // Update task with new list and position
    await updateDoc(taskRef, {
      listId: toListId,
      position: newPosition,
      updatedAt: this.getServerTimestamp()
    });

    // If moving to a different list, reorder tasks in target list
    if (fromListId !== toListId) {
      await this.reorderTasksAfterMove(boardId, toListId, taskId, newPosition);
    }

    // Invalidate cache for both lists
    await Promise.all([
      invalidateCache(`tasks:${boardId}:${fromListId}`),
      invalidateCache(`tasks:${boardId}:${toListId}`)
    ]);

    console.log('✅ SERVICE: Task moved successfully');
  } catch (error) {
    console.error('❌ SERVICE: Task move failed:', error);
    throw error;
  }
}

// ✅ HELPER METHOD: reorderTasksAfterMove (referenced above)
private async reorderTasksAfterMove(
  boardId: string, 
  listId: string, 
  movedTaskId: string, 
  newPosition: number
): Promise<void> {
  try {
    const tasks = await this.getListTasks(boardId, listId);
    
    // Filter out the moved task and get others
    const otherTasks = tasks.filter(t => t.id !== movedTaskId);
    
    // Update positions for all tasks
    const batch = writeBatch(this.db);
    
    otherTasks.forEach((task, index) => {
      const adjustedIndex = index >= newPosition ? index + 1 : index;
      const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', task.id);
      batch.update(taskRef, {
        position: adjustedIndex,
        updatedAt: this.getServerTimestamp()
      });
    });
    
    await batch.commit();
    
    // Invalidate cache
    await invalidateCache(`tasks:${boardId}:${listId}`);
    
  } catch (error) {
    console.error('❌ Error reordering tasks after move:', error);
    throw error;
  }
}

// ✅ ADDITIONAL HELPER: Move single task between lists (alternative method)
async moveTaskBetweenListsWithPosition(
  boardId: string,
  taskId: string,
  sourceListId: string,
  targetListId: string,
  targetPosition: number
): Promise<void> {
  try {
    const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
    
    await updateDoc(taskRef, {
      listId: targetListId,
      position: targetPosition,
      updatedAt: this.getServerTimestamp()
    });

    // Invalidate both list caches
    await Promise.all([
      invalidateCache(`tasks:${boardId}:${sourceListId}`),
      invalidateCache(`tasks:${boardId}:${targetListId}`)
    ]);

    console.log('✅ Task moved between lists with position');
  } catch (error) {
    console.error('❌ Error moving task between lists:', error);
    throw error;
  }
}

// ✅ ADDITIONAL HELPER: Bulk task operations
async bulkMoveTasksToList(
  boardId: string,
  taskIds: string[],
  targetListId: string
): Promise<void> {
  try {
    const batch = writeBatch(this.db);
    
    // Get current tasks in target list to determine starting position
    const targetListTasks = await this.getListTasks(boardId, targetListId);
    let nextPosition = targetListTasks.length;
    
    taskIds.forEach(taskId => {
      const taskRef = doc(this.db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      batch.update(taskRef, {
        listId: targetListId,
        position: nextPosition++,
        updatedAt: this.getServerTimestamp()
      });
    });
    
    await batch.commit();
    
    // Invalidate target list cache
    await invalidateCache(`tasks:${boardId}:${targetListId}`);
    
    console.log('✅ Bulk moved tasks to list');
  } catch (error) {
    console.error('❌ Error bulk moving tasks:', error);
    throw error;
  }
}


  async deleteListWithCompleteCleanup(boardId: string, listId: string): Promise<void> {
    try {
      const tasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
        where('listId', '==', listId)
      );
      
      const tasksSnapshot = await getDocs(tasksQuery);
      
      const taskDeletionPromises = tasksSnapshot.docs.map(taskDoc => 
        this.deleteTaskWithCleanup(boardId, taskDoc.id)
      );
      
      if (taskDeletionPromises.length > 0) {
        await Promise.all(taskDeletionPromises);
      }

      const listRef = doc(db, this.BOARDS_COLLECTION, boardId, 'lists', listId);
      await deleteDoc(listRef);
      
      await this.reorderListsAfterDeletion(boardId, listId);
      
      // Invalidate related caches
      await Promise.all([
        invalidateCache(`lists:${boardId}`),
        invalidateCache(`tasks:${boardId}:${listId}`)
      ]);
    } catch (error) {
      console.error('❌ Error deleting list:', error);
      throw new Error(`Failed to delete list: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async updateListPositions(boardId: string, listUpdates: { id: string; position: number }[]): Promise<void> {
    try {
      if (!listUpdates || listUpdates.length === 0) {
        return;
      }
      
      const batch = writeBatch(db);
      let updateCount = 0;
      
      for (const update of listUpdates) {
        if (!update.id) continue;
        
        const listRef = doc(db, this.BOARDS_COLLECTION, boardId, 'lists', update.id);
        
        const listDoc = await getDoc(listRef);
        if (!listDoc.exists()) continue;
        
        batch.update(listRef, { 
          position: update.position,
          updatedAt: this.getServerTimestamp()
        });
        updateCount++;
      }
      
      if (updateCount > 0) {
        await batch.commit();
        
        // Invalidate lists cache
        await invalidateCache(`lists:${boardId}`);
      }
    } catch (error) {
      console.error('❌ Error updating list positions:', error);
      throw new Error(`Failed to update list positions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async reorderListsAfterDeletion(boardId: string, deletedListId: string): Promise<void> {
    try {
      const remainingLists = await this.getBoardLists(boardId);
      
      if (remainingLists.length === 0) {
        return;
      }
      
      const sortedLists = remainingLists.sort((a, b) => (a.position || 0) - (b.position || 0));
      
      const listUpdates = sortedLists.map((list, index) => ({
        id: list.id,
        position: index
      }));
      
      await this.updateListPositions(boardId, listUpdates);
    } catch (error) {
      console.error('❌ Error reordering lists after deletion:', error);
    }
  }

  // ========================================================================
  // ✅ TASK OPERATIONS WITH CACHE INVALIDATION
  // ========================================================================

  async getTaskById(boardId: string, taskId: string): Promise<BoardTask | null> {
    try {
      const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      const snapshot = await getDoc(taskRef);
      
      if (snapshot.exists()) {
        const data = snapshot.data();
        return this.convertTimestamps({ id: snapshot.id, ...data }) as BoardTask;
      } else {
        return null;
      }
    } catch (error) {
      console.error('❌ Error fetching task:', error);
      throw error;
    }
  }

  async createTask(boardId: string, data: CreateTaskData, createdBy: string): Promise<string> {
    try {
      this.validateData(data, ['listId', 'title']);
      this.validateData({ boardId, createdBy }, ['boardId', 'createdBy']);
      
      const tasksRef = collection(db, this.BOARDS_COLLECTION, boardId, 'tasks');
      const now = new Date();

      // Assignment history
      const assignmentHistory: TaskAssignment[] = [];
      if (data.assignedTo && data.assignedTo.length > 0) {
        data.assignedTo.forEach(userId => {
          assignmentHistory.push({
            userId,
            assignedAt: now,
            assignedBy: createdBy
          });
        });
      }

      const taskData: Record<string, any> = {
        boardId,
        listId: data.listId,
        title: data.title.trim(),
        description: data.description?.trim() || '',
        assignedTo: data.assignedTo || [],
        priority: data.priority || 'medium',
        status: 'todo' as const,
        position: typeof data.position === 'number' ? data.position : 0,
        tags: data.tags || [],
        links: data.links || [],
        linkPreviews: data.linkPreviews || [],
        attachments: data.attachments || [],
        completions: [],
        isFullyCompleted: false,
        statusHistory: [],
        assignmentHistory,
        createdAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp(),
        createdBy
      };

      // Handle dueDate
      if (data.dueDate && data.dueDate instanceof Date && !isNaN(data.dueDate.getTime())) {
        taskData.dueDate = Timestamp.fromDate(data.dueDate);
      }

      // Handle estimatedDays
      if (typeof data.estimatedDays === 'number' && data.estimatedDays > 0) {
        taskData.estimatedDays = data.estimatedDays;
      }

      const docRef = await addDoc(tasksRef, taskData);
      
      // Invalidate task cache for this list
      await invalidateCache(`tasks:${boardId}:${data.listId}`);
      
      return docRef.id;
    } catch (error) {
      console.error('❌ Task creation failed:', error);
      throw new Error(`Failed to create task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async createTaskWithEnhancedPreviews(
    boardId: string,
    data: CreateTaskData & { files?: File[] },
    createdBy: string
  ): Promise<{ taskId: string; linkPreviews: LinkPreview[] }> {
    try {
      if (!boardId) throw new Error('Board ID is required');
      if (!data.listId) throw new Error('List ID is required');
      if (!data.title?.trim()) throw new Error('Task title is required');

      let uploadedFiles: TaskAttachment[] = [];
      if (data.files && data.files.length > 0) {
        const fileUploads = data.files.map(file => ({
          file,
          id: Math.random().toString(36).substr(2, 9),
          name: file.name,
          size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
          uploading: false,
          progress: 0
        }));

        uploadedFiles = await this.uploadTaskFiles(fileUploads);
      }

      let linkPreviews: LinkPreview[] = [];
      if (data.links && data.links.length > 0) {
        try {
          linkPreviews = await extractMultipleLinkPreviews(data.links, 'temp-task', 1);
        } catch (error) {
          console.warn('❌ Link preview extraction failed:', error);
        }
      }

      // Create enhanced task data
      const enhancedTaskData: CreateTaskData = {
        listId: data.listId,
        title: data.title.trim(),
        description: data.description?.trim() || '',
        priority: data.priority || 'medium',
        tags: data.tags || [],
        assignedTo: data.assignedTo || [],
        links: data.links || [],
        attachments: uploadedFiles,
        linkPreviews: linkPreviews,
        position: typeof data.position === 'number' ? data.position : 0
      };

      // Only add dueDate if it's a valid Date object
      if (data.dueDate && data.dueDate instanceof Date && !isNaN(data.dueDate.getTime())) {
        enhancedTaskData.dueDate = data.dueDate;
      }

      // Only add estimatedDays if it's a positive number
      if (typeof data.estimatedDays === 'number' && data.estimatedDays > 0) {
        enhancedTaskData.estimatedDays = data.estimatedDays;
      }

      const taskId = await this.createTask(boardId, enhancedTaskData, createdBy);

      return { taskId, linkPreviews };
    } catch (error) {
      console.error('❌ Enhanced task creation failed:', error);
      throw error;
    }
  }

  async updateTask(boardId: string, taskId: string, updates: Partial<BoardTask>): Promise<void> {
    try {
      const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      
      // Get current task to determine which list cache to invalidate
      const currentTask = await getDoc(taskRef);
      if (!currentTask.exists()) {
        throw new Error('Task not found');
      }
      
      const currentListId = currentTask.data().listId;
      
      const processedUpdates = { ...updates };
      
      if (processedUpdates.dueDate !== undefined) {
        processedUpdates.dueDate = prepareForFirestore(processedUpdates.dueDate);
      }
      
      // Remove computed fields that shouldn't be directly updated
      delete processedUpdates.completions;
      delete processedUpdates.isFullyCompleted;
      delete processedUpdates.statusHistory;
      delete processedUpdates.assignmentHistory;
      delete processedUpdates.cycleTimeDays;
      delete processedUpdates.actualDays;
      delete processedUpdates.firstCompletedAt;
      delete processedUpdates.fullyCompletedAt;
      
      await updateDoc(taskRef, {
        ...processedUpdates,
        updatedAt: this.getServerTimestamp()
      });

      // Sync editable fields to linked team task
      const BOARD_TO_TEAM_FIELDS = ['title', 'description', 'assignedTo', 'priority', 'dueDate', 'tags', 'links', 'listId'] as const;
      const teamUpdates: Record<string, any> = {};
      for (const f of BOARD_TO_TEAM_FIELDS) {
        if ((processedUpdates as any)[f] !== undefined) teamUpdates[f] = (processedUpdates as any)[f];
      }
      if (processedUpdates.status !== undefined) {
        teamUpdates.status = processedUpdates.status === 'in-progress' ? 'in_progress' : processedUpdates.status;
      }
      if (Object.keys(teamUpdates).length > 0) await this.syncToTeamTask(taskId, teamUpdates);

      // Invalidate cache for current list
      await invalidateCache(`tasks:${boardId}:${currentListId}`);

      // If listId changed, also invalidate new list cache
      if (processedUpdates.listId && processedUpdates.listId !== currentListId) {
        await invalidateCache(`tasks:${boardId}:${processedUpdates.listId}`);
      }

    } catch (error) {
      console.error('❌ Error updating task:', error);
      throw error;
    }
  }

  async deleteTaskWithCleanup(boardId: string, taskId: string): Promise<void> {
    try {
      const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      const taskDoc = await getDoc(taskRef);
      
      if (!taskDoc.exists()) return;

      const taskData = taskDoc.data();
      const listId = taskData.listId;
      
      // Clean up attachments and previews
      if (taskData.attachments && Array.isArray(taskData.attachments)) {
        const attachmentDeletions = taskData.attachments.map(async (attachment: any) => {
          if (attachment.url && this.isFirebaseStorageUrl(attachment.url)) {
            return this.deleteStorageFile(attachment.url);
          }
          return Promise.resolve(false);
        });

        await Promise.allSettled(attachmentDeletions);
      }

      if (taskData.linkPreviews && Array.isArray(taskData.linkPreviews)) {
        const previewDeletions: Promise<boolean>[] = [];
        
        taskData.linkPreviews.forEach((preview: any) => {
          if (preview.screenshot && this.isFirebaseStorageUrl(preview.screenshot)) {
            previewDeletions.push(this.deleteStorageFile(preview.screenshot));
          }
          if (preview.image && this.isFirebaseStorageUrl(preview.image)) {
            previewDeletions.push(this.deleteStorageFile(preview.image));
          }
        });

        if (previewDeletions.length > 0) {
          await Promise.allSettled(previewDeletions);
        }
      }

      await deleteDoc(taskRef);
      await this.deleteLinkedTeamTask(taskId);

      // Invalidate cache
      await invalidateCache(`tasks:${boardId}:${listId}`);

    } catch (error) {
      console.error('❌ Error deleting task:', error);
      throw error;
    }
  }

  async moveTasksBetweenLists(boardId: string, taskIds: string[], fromListId: string, toListId: string): Promise<void> {
    try {
      console.log('🔍 Service: Moving tasks:', { boardId, taskIds, fromListId, toListId });
      
      if (!boardId || !taskIds?.length || fromListId === toListId) {
        console.log('❌ Service: Invalid parameters');
        return;
      }

      // Get target list size for proper positioning
      const targetListTasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
        where('listId', '==', toListId),
        orderBy('position', 'asc')
      );
      
      const targetListSnapshot = await getDocs(targetListTasksQuery);
      const startPosition = targetListSnapshot.size;
      console.log('📍 Target list current task count:', startPosition);
      
      const batch = writeBatch(db);
      
      taskIds.forEach((taskId, index) => {
        const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
        
        batch.update(taskRef, {
          listId: toListId,
          position: startPosition + index,
          updatedAt: this.getServerTimestamp()
        });
      });
      
      console.log('🚀 Committing batch...');
      await batch.commit();
      console.log('✅ Batch committed successfully');

      // Sync listId change to linked team tasks
      await Promise.allSettled(taskIds.map(id => this.syncToTeamTask(id, { listId: toListId })));

      // Invalidate both list caches
      await Promise.all([
        invalidateCache(`tasks:${boardId}:${fromListId}`),
        invalidateCache(`tasks:${boardId}:${toListId}`)
      ]);
      
    } catch (error) {
      console.error('❌ Service error:', error);
      throw new Error(`Failed to move tasks: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async sortTasksInList(
    boardId: string, 
    listId: string, 
    sortType: TaskSortType
  ): Promise<void> {
    try {
      const tasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
        where('listId', '==', listId),
        orderBy('position', 'asc')
      );
      
      const tasksSnapshot = await getDocs(tasksQuery);
      const tasks = tasksSnapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as BoardTask[];
      
      if (tasks.length === 0) {
        return;
      }
      
      let sortedTasks = [...tasks];
      
      switch (sortType) {
        case 'newest':
          sortedTasks.sort((a, b) => {
            const dateA = toDate(a.createdAt);
            const dateB = toDate(b.createdAt);
            return dateB.getTime() - dateA.getTime();
          });
          break;
          
        case 'oldest':
          sortedTasks.sort((a, b) => {
            const dateA = toDate(a.createdAt);
            const dateB = toDate(b.createdAt);
            return dateA.getTime() - dateB.getTime();
          });
          break;
          
        case 'alphabetical':
          sortedTasks.sort((a, b) => 
            (a.title || '').toLowerCase().localeCompare((b.title || '').toLowerCase())
          );
          break;
          
        case 'priority':
          const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
          sortedTasks.sort((a, b) => {
            const priorityA = priorityOrder[a.priority || 'medium'];
            const priorityB = priorityOrder[b.priority || 'medium'];
            return priorityB - priorityA;
          });
          break;
          
        case 'dueDate':
          sortedTasks.sort((a, b) => {
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            
            const dateA = toDate(a.dueDate);
            const dateB = toDate(b.dueDate);
            return dateA.getTime() - dateB.getTime();
          });
          break;
          
        case 'completionRate':
          sortedTasks.sort((a, b) => {
            const getCompletionRate = (task: BoardTask) => {
              if (task.assignedTo.length === 0) return 0;
              return (task.completions?.length || 0) / task.assignedTo.length;
            };
            
            const rateA = getCompletionRate(a);
            const rateB = getCompletionRate(b);
            return rateB - rateA;
          });
          break;
          
        default:
          return;
      }
      
      // Use batch update for better performance
      const batch = writeBatch(db);
      
      sortedTasks.forEach((task, index) => {
        const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', task.id);
        batch.update(taskRef, {
          position: index,
          updatedAt: this.getServerTimestamp()
        });
      });
      
      await batch.commit();
      
      // Invalidate cache
      await invalidateCache(`tasks:${boardId}:${listId}`);
      
    } catch (error) {
      console.error('❌ sortTasksInList error:', error);
      throw new Error(`Failed to sort tasks by ${sortType}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ========================================================================
  // ✅ TASK COMPLETION & STATUS OPERATIONS
  // ========================================================================

  async uploadTaskFiles(files: FileUpload[]): Promise<TaskAttachment[]> {
    const uploadPromises = files.map(async (fileUpload) => {
      try {
        const file = fileUpload.file;
        const timestamp = Date.now();
        const filename = `${timestamp}_${file.name}`;
        const fileRef = ref(storage, `Board Management/attachments/${filename}`);
        
        const uploadTask = uploadBytesResumable(fileRef, file);
        
        return new Promise<TaskAttachment>((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            },
            (error) => {
              reject(error);
            },
            async () => {
              try {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                const attachment: TaskAttachment = {
                  name: file.name,
                  url: downloadURL,
                  size: file.size,
                  type: file.type,
                  uploadedAt: new Date()
                };
                resolve(attachment);
              } catch (error) {
                reject(error);
              }
            }
          );
        });
      } catch (error) {
        throw error;
      }
    });

    try {
      const results = await Promise.all(uploadPromises);
      return results;
    } catch (error) {
      throw new Error('Failed to upload one or more files');
    }
  }

  async completeTaskByUser(boardId: string, taskId: string, completionData: TaskCompletionData): Promise<void> {
    try {
      const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      const taskDoc = await getDoc(taskRef);
      
      if (!taskDoc.exists()) {
        throw new Error('Task not found');
      }

      const taskData = taskDoc.data() as BoardTask;
      const now = new Date();

      if (!taskData.assignedTo.includes(completionData.userId)) {
        throw new Error('User is not assigned to this task');
      }

      const existingCompletion = taskData.completions?.find(c => c.userId === completionData.userId);
      if (existingCompletion) {
        throw new Error('User has already completed this task');
      }

      const completion: TaskCompletion = {
        userId: completionData.userId,
        completedAt: now,
        timeSpentDays: completionData.timeSpentDays,
        completionNote: completionData.completionNote
      };

      const updatedCompletions = [...(taskData.completions || []), completion];
      const allAssignedCompleted = taskData.assignedTo.every(userId => 
        updatedCompletions.some(c => c.userId === userId)
      );

      const updateData: any = {
        completions: updatedCompletions,
        updatedAt: this.getServerTimestamp()
      };

      if (updatedCompletions.length === 1) {
        updateData.firstCompletedAt = now;
      }

      if (allAssignedCompleted) {
        updateData.isFullyCompleted = true;
        updateData.fullyCompletedAt = now;
        updateData.status = 'done';

        const createdDate = toDate(taskData.createdAt);
        updateData.cycleTimeDays = this.calculateDaysBetween(createdDate, now);

        if (taskData.startedAt) {
          const startedDate = toDate(taskData.startedAt);
          updateData.actualDays = this.calculateDaysBetween(startedDate, now);
        }

        const statusChange: TaskStatusChange = {
          fromStatus: taskData.status,
          toStatus: 'done',
          changedAt: now,
          changedBy: completionData.userId,
          timeInPreviousStatusDays: taskData.statusHistory.length > 0 
            ? this.calculateDaysBetween(
                taskData.statusHistory[taskData.statusHistory.length - 1].changedAt,
                now
              )
            : this.calculateDaysBetween(createdDate, now)
        };

        updateData.statusHistory = [...(taskData.statusHistory || []), statusChange];
      }

      await updateDoc(taskRef, updateData);

      // Mirror completion to linked team task
      try {
        const teamTaskSnap = await getDocs(query(collection(db, 'team-tasks'), where('boardTaskId', '==', taskId)));
        if (!teamTaskSnap.empty) {
          const ttRef = teamTaskSnap.docs[0].ref;
          const ttData = teamTaskSnap.docs[0].data();
          const ttCompletions = ttData.completions ?? [];
          if (!ttCompletions.some((c: any) => c.userId === completionData.userId)) {
            const newTtCompletions = [...ttCompletions, { userId: completionData.userId, completedAt: now }];
            const ttAssignedTo: string[] = ttData.assignedTo ?? [];
            const ttFullyCompleted = ttAssignedTo.length > 0 && ttAssignedTo.every((id: string) => newTtCompletions.some(c => c.userId === id));
            await updateDoc(ttRef, {
              completions: newTtCompletions,
              isFullyCompleted: ttFullyCompleted,
              ...(ttFullyCompleted ? { status: 'done' } : {}),
              updatedAt: this.getServerTimestamp(),
            });
          }
        }
      } catch (err) {
        console.error('[BoardService] team task completion sync failed:', err);
      }

      // Invalidate cache
      await invalidateCache(`tasks:${boardId}:${taskData.listId}`);

    } catch (error) {
      console.error('❌ Error completing task:', error);
      throw error;
    }
  }

  async uncompleteTaskByUser(boardId: string, taskId: string, userId: string): Promise<void> {
    try {
      const taskRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId);
      const taskDoc = await getDoc(taskRef);
      
      if (!taskDoc.exists()) {
        throw new Error('Task not found');
      }

      const taskData = taskDoc.data() as BoardTask;
      const updatedCompletions = (taskData.completions || []).filter(c => c.userId !== userId);
      
      const updateData: any = {
        completions: updatedCompletions,
        isFullyCompleted: false,
        updatedAt: this.getServerTimestamp()
      };

      if (updatedCompletions.length === 0) {
        updateData.firstCompletedAt = null;
        updateData.fullyCompletedAt = null;
        updateData.status = taskData.statusHistory.length > 0 
          ? taskData.statusHistory[taskData.statusHistory.length - 1].fromStatus 
          : 'todo';
      } else if (taskData.isFullyCompleted) {
        updateData.fullyCompletedAt = null;
        updateData.status = 'in-progress';
      }

      await updateDoc(taskRef, updateData);

      // Mirror un-completion to linked team task
      try {
        const teamTaskSnap = await getDocs(query(collection(db, 'team-tasks'), where('boardTaskId', '==', taskId)));
        if (!teamTaskSnap.empty) {
          const ttRef = teamTaskSnap.docs[0].ref;
          const ttData = teamTaskSnap.docs[0].data();
          const newTtCompletions = (ttData.completions ?? []).filter((c: any) => c.userId !== userId);
          await updateDoc(ttRef, {
            completions: newTtCompletions,
            isFullyCompleted: false,
            ...(ttData.status === 'done' ? { status: 'in_progress' } : {}),
            updatedAt: this.getServerTimestamp(),
          });
        }
      } catch (err) {
        console.error('[BoardService] team task un-completion sync failed:', err);
      }

      // Invalidate cache
      await invalidateCache(`tasks:${boardId}:${taskData.listId}`);

    } catch (error) {
      console.error('❌ Error uncompleting task:', error);
      throw error;
    }
  }

  getTaskCompletionStatus(task: BoardTask, currentUserId: string): TaskCompletionStatus {
    const completedUsers = (task.completions || []).map(c => c.userId);
    const pendingUsers = task.assignedTo.filter(userId => !completedUsers.includes(userId));
    const completionPercentage = task.assignedTo.length > 0 
      ? Math.round((completedUsers.length / task.assignedTo.length) * 100)
      : 0;

    return {
      isUserCompleted: completedUsers.includes(currentUserId),
      completedUsers,
      pendingUsers,
      completionPercentage,
      isFullyCompleted: task.isFullyCompleted || false
    };
  }

  // ========================================================================
  // ✅ CROSS-BOARD QUERIES AND SUBSCRIPTIONS
  // ========================================================================

  async getUserTasksAcrossBoards(
    userId: string,
    limitCount: number = 20,
    lastTaskDoc?: any
  ): Promise<{ tasks: BoardTask[], hasMore: boolean, lastDoc: any }> {
    try {
      const memberBoardsQuery = query(
        collection(db, 'boards'),
        where('members', 'array-contains', userId)
      );

      const createdBoardsQuery = query(
        collection(db, 'boards'),
        where('createdBy', '==', userId)
      );

      const [memberBoards, createdBoards] = await Promise.all([
        getDocs(memberBoardsQuery),
        getDocs(createdBoardsQuery)
      ]);

      const boardIds = new Set<string>();
      memberBoards.docs.forEach(doc => boardIds.add(doc.id));
      createdBoards.docs.forEach(doc => boardIds.add(doc.id));

      if (boardIds.size === 0) {
        return { tasks: [], hasMore: false, lastDoc: null };
      }

      // Fetch tasks per board using COLLECTION-scoped queries (avoids needing
      // a COLLECTION_GROUP composite index for assignedTo + createdAt).
      const taskPromises = Array.from(boardIds).map(async (boardId) => {
        try {
          const tasksQuery = query(
            collection(db, 'boards', boardId, 'tasks'),
            where('assignedTo', 'array-contains', userId)
          );
          const snapshot = await getDocs(tasksQuery);
          return snapshot.docs.map(doc => {
            const data = doc.data();
            return this.convertTimestamps({
              id: doc.id,
              boardId,
              listId: data.listId || '',
              title: data.title || 'Untitled Task',
              description: data.description,
              assignedTo: data.assignedTo || [],
              priority: data.priority || 'medium',
              status: data.status || 'todo',
              position: data.position || 0,
              tags: data.tags || [],
              links: data.links,
              linkPreviews: data.linkPreviews,
              attachments: data.attachments,
              dueDate: data.dueDate,
              completions: data.completions || [],
              isFullyCompleted: data.isFullyCompleted || false,
              statusHistory: data.statusHistory || [],
              assignmentHistory: data.assignmentHistory || [],
              totalTimeSpentDays: data.totalTimeSpentDays,
              estimatedDays: data.estimatedDays,
              actualDays: data.actualDays,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
              startedAt: data.startedAt,
              firstCompletedAt: data.firstCompletedAt,
              fullyCompletedAt: data.fullyCompletedAt,
              createdBy: data.createdBy || userId,
              cycleTimeDays: data.cycleTimeDays,
              leadTimeDays: data.leadTimeDays,
              waitTimeDays: data.waitTimeDays
            });
          });
        } catch {
          return [];
        }
      });

      const allTaskArrays = await Promise.all(taskPromises);
      const allTasks = allTaskArrays.flat() as BoardTask[];

      // Sort by createdAt descending in memory
      allTasks.sort((a, b) => {
        const aTime = toDate(a.createdAt).getTime();
        const bTime = toDate(b.createdAt).getTime();
        return bTime - aTime;
      });

      const tasks = allTasks.slice(0, limitCount);
      const hasMore = allTasks.length > limitCount;

      return { tasks, hasMore, lastDoc: null };

    } catch (error) {
      console.error('❌ Error fetching user tasks across boards:', error);
      throw new Error(`Failed to fetch tasks: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  subscribeToUserTasksAcrossBoards(
    userId: string, 
    callback: (tasks: BoardTask[]) => void
  ): () => void {
    const unsubscribes: (() => void)[] = [];
    let boardTasksMap = new Map<string, BoardTask[]>();
    let isInitialized = false;

    const updateAggregatedTasks = () => {
      const allTasks = Array.from(boardTasksMap.values()).flat();
      
      const sortedTasks = allTasks.sort((a, b) => {
        const priorityOrder: { [key: string]: number } = { 'high': 3, 'medium': 2, 'low': 1 };
        const aPriority = priorityOrder[a.priority] || 2;
        const bPriority = priorityOrder[b.priority] || 2;
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        
        const aTime = toDate(a.createdAt).getTime();
        const bTime = toDate(b.createdAt).getTime();
        
        return bTime - aTime;
      });

      callback(sortedTasks);
    };

    const setupSubscriptions = async () => {
      try {
        const memberBoardsQuery = query(
          collection(db, 'boards'),
          where('members', 'array-contains', userId)
        );
        
        const createdBoardsQuery = query(
          collection(db, 'boards'), 
          where('createdBy', '==', userId)
        );
        
        const [memberBoards, createdBoards] = await Promise.all([
          getDocs(memberBoardsQuery),
          getDocs(createdBoardsQuery)
        ]);
        
        const boardIds = new Set<string>();
        memberBoards.docs.forEach(doc => boardIds.add(doc.id));
        createdBoards.docs.forEach(doc => boardIds.add(doc.id));
        
        if (boardIds.size === 0) {
          callback([]);
          return;
        }
        
        console.log('🔔 Setting up subscriptions for', boardIds.size, 'boards');
        
        Array.from(boardIds).forEach((boardId) => {
          try {
            const tasksQuery = query(
              collection(db, 'boards', boardId, 'tasks'),
              where('assignedTo', 'array-contains', userId),
              limit(20)
            );
            
            const unsubscribe = onSnapshot(
              tasksQuery,
              (tasksSnapshot) => {
                const boardTasks = tasksSnapshot.docs.map(doc => {
                  const data = doc.data();
                  return this.convertTimestamps({
                    id: doc.id,
                    boardId: boardId,
                    listId: data.listId || '',
                    title: data.title || 'Untitled Task',
                    description: data.description,
                    assignedTo: data.assignedTo || [],
                    priority: data.priority || 'medium',
                    status: data.status || 'todo',
                    position: data.position || 0,
                    tags: data.tags || [],
                    links: data.links,
                    linkPreviews: data.linkPreviews,
                    attachments: data.attachments,
                    dueDate: data.dueDate,
                    completions: data.completions || [],
                    isFullyCompleted: data.isFullyCompleted || false,
                    statusHistory: data.statusHistory || [],
                    assignmentHistory: data.assignmentHistory || [],
                    totalTimeSpentDays: data.totalTimeSpentDays,
                    estimatedDays: data.estimatedDays,
                    actualDays: data.actualDays,
                    createdAt: data.createdAt || new Date(),
                    updatedAt: data.updatedAt || new Date(),
                    startedAt: data.startedAt,
                    firstCompletedAt: data.firstCompletedAt,
                    fullyCompletedAt: data.fullyCompletedAt,
                    createdBy: data.createdBy || userId,
                    cycleTimeDays: data.cycleTimeDays,
                    leadTimeDays: data.leadTimeDays,
                    waitTimeDays: data.waitTimeDays
                  });
                });

                boardTasksMap.set(boardId, boardTasks as BoardTask[]);
                updateAggregatedTasks();

                if (!isInitialized) {
                  console.log('✅ Initial subscription data loaded for board:', boardId.slice(-4));
                }
              },
              (error) => {
                console.error(`❌ Error in board ${boardId} tasks subscription:`, error);
                boardTasksMap.delete(boardId);
                updateAggregatedTasks();
              }
            );
            
            unsubscribes.push(unsubscribe);
            
          } catch (error) {
            console.error(`❌ Failed to setup subscription for board ${boardId}:`, error);
          }
        });

        isInitialized = true;
        
      } catch (error) {
        console.error('❌ Failed to setup user tasks subscriptions:', error);
        callback([]);
      }
    };

    setupSubscriptions();

    return () => {
      console.log('🔇 Cleaning up user tasks subscriptions for', unsubscribes.length, 'boards');
      unsubscribes.forEach(unsub => {
        try {
          unsub();
        } catch (error) {
          console.error('❌ Error during unsubscribe:', error);
        }
      });
      boardTasksMap.clear();
    };
  }

  subscribeToAllBoardTasks(
    userId: string,
    boards: any[],
    callback: (tasks: BoardTask[]) => void
  ): () => void {
    const unsubscribes: (() => void)[] = [];
    let boardTasksMap = new Map<string, BoardTask[]>();

    const updateAllTasks = () => {
      const allTasks = Array.from(boardTasksMap.values()).flat();
      
      const getTimeValue = (value: Date | Timestamp | any): number => {
        if (!value) return 0;
        if (value instanceof Date) return value.getTime();
        if (value instanceof Timestamp) return value.toDate().getTime();
        return new Date(value).getTime() || 0;
      };

      const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      const sortedTasks = allTasks.sort((a, b) => {
        const aPriority = priorityOrder[a.priority as keyof typeof priorityOrder] || 2;
        const bPriority = priorityOrder[b.priority as keyof typeof priorityOrder] || 2;
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        
        return getTimeValue(b.createdAt) - getTimeValue(a.createdAt);
      });

      callback(sortedTasks);
    };

    console.log('🔔 Setting up subscriptions for ALL tasks in', boards.length, 'boards');

    boards.forEach((board) => {
      try {
        const tasksQuery = query(collection(db, 'boards', board.id, 'tasks'));
        
        const unsubscribe = onSnapshot(
          tasksQuery,
          (tasksSnapshot) => {
            const boardTasks = tasksSnapshot.docs.map(doc => {
              const data = doc.data();
              return this.convertTimestamps({
                id: doc.id,
                boardId: board.id,
                ...data,
                assignedTo: data.assignedTo || [],
                tags: data.tags || [],
                links: data.links || [],
                linkPreviews: data.linkPreviews || [],
                attachments: data.attachments || [],
                completions: data.completions || [],
                statusHistory: data.statusHistory || [],
                assignmentHistory: data.assignmentHistory || [],
                isFullyCompleted: data.isFullyCompleted || false
              });
            }) as BoardTask[];

            boardTasksMap.set(board.id, boardTasks);
            updateAllTasks();
          },
          (error) => {
            console.error(`❌ Error in board ${board.id} all tasks subscription:`, error);
            boardTasksMap.delete(board.id);
            updateAllTasks();
          }
        );
        
        unsubscribes.push(unsubscribe);
        
      } catch (error) {
        console.error(`❌ Failed to setup subscription for board ${board.id}:`, error);
      }
    });

    return () => {
      console.log('🔇 Cleaning up ALL board tasks subscriptions');
      unsubscribes.forEach(unsub => unsub());
      boardTasksMap.clear();
    };
  }

  // ========================================================================
  // ✅ ANALYTICS & UTILITIES
  // ========================================================================

  async getBoardAnalytics(boardId: string): Promise<any> {
    try {
      const tasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks')
      );
      
      const tasksSnapshot = await getDocs(tasksQuery);
      const tasks = tasksSnapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data,
          assignedTo: data.assignedTo || [],
          tags: data.tags || [],
          links: data.links || [],
          linkPreviews: data.linkPreviews || [],
          attachments: data.attachments || [],
          completions: data.completions || [],
          statusHistory: data.statusHistory || [],
          assignmentHistory: data.assignmentHistory || [],
          isFullyCompleted: data.isFullyCompleted || false
        });
      }) as BoardTask[];

      const analytics = {
        totalTasks: tasks.length,
        completedTasks: tasks.filter(t => t.status === 'done').length,
        inProgressTasks: tasks.filter(t => t.status === 'in-progress').length,
        todoTasks: tasks.filter(t => t.status === 'todo').length,
        reviewTasks: tasks.filter(t => t.status === 'review').length,
        overdueTasks: tasks.filter(t => t.dueDate && toDate(t.dueDate) < new Date()).length,
        tasksByPriority: {
          high: tasks.filter(t => t.priority === 'high').length,
          medium: tasks.filter(t => t.priority === 'medium').length,
          low: tasks.filter(t => t.priority === 'low').length,
        },
        avgCompletionTime: this.calculateAverageCompletionTime(tasks),
        productivityMetrics: this.calculateProductivityMetrics(tasks),
      };

      return analytics;
    } catch (error) {
      console.error('❌ Error fetching analytics:', error);
      throw new Error('Failed to fetch analytics');
    }
  }

  private calculateAverageCompletionTime(tasks: BoardTask[]): number {
    const completedTasks = tasks.filter(t => t.status === 'done' && t.createdAt && t.updatedAt);
    
    if (completedTasks.length === 0) return 0;
    
    const totalTime = completedTasks.reduce((sum, task) => {
      const createdAt = toDate(task.createdAt);
      const updatedAt = toDate(task.updatedAt);
      return sum + (updatedAt.getTime() - createdAt.getTime());
    }, 0);
    
    return Math.round(totalTime / completedTasks.length / (1000 * 60 * 60 * 24));
  }

  private calculateProductivityMetrics(tasks: BoardTask[]): any {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    const recentTasks = tasks.filter(t => {
      const createdAt = toDate(t.createdAt);
      return createdAt >= thirtyDaysAgo;
    });
    
    const completedRecent = recentTasks.filter(t => t.status === 'done');
    
    return {
      tasksCreatedLast30Days: recentTasks.length,
      tasksCompletedLast30Days: completedRecent.length,
      completionRate: recentTasks.length > 0 ? (completedRecent.length / recentTasks.length) * 100 : 0,
      averageTasksPerDay: recentTasks.length / 30,
    };
  }

  validateFile(file: File): { valid: boolean; error?: string } {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/pdf',
      'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];

    if (file.size > maxSize) {
      return { valid: false, error: 'File size exceeds 10MB limit' };
    }

    if (!allowedTypes.includes(file.type)) {
      return { valid: false, error: 'File type not supported' };
    }

    return { valid: true };
  }

  getFileTypeIcon(filename: string, mimeType?: string): string {
    const extension = filename.split('.').pop()?.toLowerCase();
    
    if (mimeType?.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg'].includes(extension || '')) {
      return '🖼️';
    }
    
    if (['pdf'].includes(extension || '')) {
      return '📄';
    }
    
    if (['doc', 'docx'].includes(extension || '')) {
      return '📝';
    }
    
    if (['xls', 'xlsx'].includes(extension || '')) {
      return '📊';
    }
    
    if (['ppt', 'pptx'].includes(extension || '')) {
      return '📺';
    }
    
    if (['txt', 'md'].includes(extension || '')) {
      return '📄';
    }
    
    if (['zip', 'rar', '7z'].includes(extension || '')) {
      return '📦';
    }
    
    return '📁';
  }

  // ========================================================================
  // ✅ COMMENT OPERATIONS
  // ========================================================================

  async getTaskComments(boardId: string, taskId: string): Promise<TaskComment[]> {
    try {
      const commentsRef = collection(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId, 'comments');
      const q = query(commentsRef, orderBy('createdAt', 'asc'));
      const snapshot = await getDocs(q);
      
      const comments = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data
        });
      }) as TaskComment[];
      
      return comments;
    } catch (error) {
      console.error('❌ Error fetching comments:', error);
      throw new Error('Failed to fetch comments');
    }
  }

async createComment(boardId: string, taskId: string, data: CreateCommentData, authorId: string): Promise<string> {
  try {
    this.validateData(data, ['content']);
    this.validateData({ boardId, taskId, authorId }, ['boardId', 'taskId', 'authorId']);
    
    const commentsRef = collection(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId, 'comments');
    
    // ✅ FIXED: Use author data from CreateCommentData instead of getUserData
    const commentData = {
      taskId,
      boardId,
      content: data.content.trim(),
      authorId,
      // ✅ FIXED: Use data passed from component, not fallback
      authorName: data.authorName || 'Unknown User',
      authorType: data.authorType || 'USER',
      authorProject: data.authorProject || null,
      authorProfileImage: data.authorProfileImage || null,
      mentions: data.mentions || [],
      attachments: data.attachments || [],
      replyTo: data.replyTo || null,
      isEdited: false,
      createdAt: this.getServerTimestamp(),
      updatedAt: this.getServerTimestamp()
    };

    const docRef = await addDoc(commentsRef, commentData);
    return docRef.id;
  } catch (error) {
    console.error('❌ Error creating comment:', error);
    throw new Error(`Failed to create comment: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}


  async updateComment(boardId: string, taskId: string, commentId: string, updates: UpdateCommentData): Promise<void> {
    try {
      this.validateData({ boardId, taskId, commentId }, ['boardId', 'taskId', 'commentId']);
      this.validateData(updates, ['content']);
      
      const commentRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId, 'comments', commentId);
      
      const commentDoc = await getDoc(commentRef);
      if (!commentDoc.exists()) {
        throw new Error(`Comment not found: ${commentId}`);
      }
      
      const updateData = {
        content: updates.content.trim(),
        mentions: updates.mentions || [],
        isEdited: true,
        editedAt: this.getServerTimestamp(),
        updatedAt: this.getServerTimestamp()
      };
      
      await updateDoc(commentRef, updateData);
    } catch (error) {
      console.error('❌ Error updating comment:', error);
      throw new Error(`Failed to update comment: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deleteComment(boardId: string, taskId: string, commentId: string): Promise<void> {
    try {
      this.validateData({ boardId, taskId, commentId }, ['boardId', 'taskId', 'commentId']);
      
      const commentRef = doc(db, this.BOARDS_COLLECTION, boardId, 'tasks', taskId, 'comments', commentId);
      
      const commentDoc = await getDoc(commentRef);
      if (!commentDoc.exists()) {
        throw new Error(`Comment not found: ${commentId}`);
      }
      
      await deleteDoc(commentRef);
    } catch (error) {
      console.error('❌ Error deleting comment:', error);
      throw new Error(`Failed to delete comment: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ========================================================================
  // ✅ LEGACY METHODS (for compatibility)
  // ========================================================================

  async getBoardTasks(boardId: string): Promise<BoardTask[]> {
    try {
      const q = query(
        collection(db, this.BOARDS_COLLECTION, boardId, 'tasks'),
        orderBy('position', 'asc')
      );
      
      const snapshot = await getDocs(q);
      
      const tasks = snapshot.docs.map(doc => {
        const data = doc.data();
        return this.convertTimestamps({
          id: doc.id,
          ...data,
          assignedTo: data.assignedTo || [],
          tags: data.tags || [],
          links: data.links || [],
          linkPreviews: data.linkPreviews || [],
          attachments: data.attachments || [],
          completions: data.completions || [],
          statusHistory: data.statusHistory || [],
          assignmentHistory: data.assignmentHistory || [],
          isFullyCompleted: data.isFullyCompleted || false
        });
      }) as BoardTask[];
      
      return tasks;
    } catch (error) {
      console.error('❌ Error fetching board tasks:', error);
      throw new Error('Failed to fetch tasks');
    }
  }

  async getTasksByListId(boardId: string, listId: string): Promise<BoardTask[]> {
    return this.getListTasks(boardId, listId);
  }
}

export const enhancedBoardService = new EnhancedBoardService();
export default enhancedBoardService;
