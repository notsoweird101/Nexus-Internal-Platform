import enhancedBoardService from '../../boards/_services/boardService';
import { TeamTaskService } from './team-task-service';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  QueryDocumentSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../../utils/init-firebase';
import {
  Team,
  CreateTeamData,
  UpdateTeamData,
  TeamSearchFilters,
  TeamStats
} from '../_types/team.types';

const TEAMS_COLLECTION = 'teams';
const TEAM_STATS_COLLECTION = 'teamStats';

export class TeamService {

  // Create a new team
  static async createTeam(teamData: CreateTeamData, createdBy: string): Promise<string> {
    try {
      const batch = writeBatch(db);

      // Create team document
      const teamRef = doc(collection(db, TEAMS_COLLECTION));
      const teamDoc: Omit<Team, 'id'> = {
        ...teamData,
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any,
        createdBy,
        isActive: true,
        // Ensure evaluation fields are properly set
        allowedTeamEvaluation: teamData.allowedTeamEvaluation || false,
        evalConfigs: teamData.evalConfigs || [],
        boards: teamData.boards || []
      };

      batch.set(teamRef, teamDoc);

      // Create initial team stats
      const statsRef = doc(collection(db, TEAM_STATS_COLLECTION));
      const statsDoc: Omit<TeamStats, 'teamId'> = {
        totalMembers: teamData.teamMembers.length + 1, // +1 for representative
        activeMembers: teamData.teamMembers.length + 1,
        onlineMembers: 0,
        dailyProduction: 0,
        weeklyProduction: 0,
        monthlyProduction: 0,
        averageProductionTime: 0,
        lastUpdated: serverTimestamp() as any
      };

      batch.set(statsRef, { ...statsDoc, teamId: teamRef.id });

      await batch.commit();

      // Create the team board and link it back
      try {
        const boardId = await enhancedBoardService.createBoard({
          name: teamData.teamName,
          description: teamData.teamDescription,
          members: [...new Set([...teamData.teamMembers, teamData.teamRepresentative].filter(Boolean))],
          createdBy: teamData.teamRepresentative || createdBy,
        });
        await updateDoc(teamRef, { boardId, boards: [boardId] });
      } catch (boardError) {
        console.error('Error creating team board:', boardError);
        // Non-fatal — team exists, board can be created later
      }

      // If evaluation is enabled, set up initial evaluation documents
      if (teamData.allowedTeamEvaluation && teamData.evalConfigs && teamData.evalConfigs.length > 0) {
        try {
          await this.initializeTeamEvaluations(teamRef.id, teamData.evalConfigs);
        } catch (evalError) {
          console.error('Error setting up team evaluations:', evalError);
          // Don't fail team creation if evaluation setup fails
        }
      }

      return teamRef.id;
    } catch (error) {
      console.error('Error creating team:', error);
      throw new Error('Failed to create team');
    }
  }

  // Initialize team evaluations
  private static async initializeTeamEvaluations(teamId: string, evalConfigs: any[]) {
    try {
      const batch = writeBatch(db);

      for (const config of evalConfigs) {
        const evalRef = doc(collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`));
        const evalData = {
          teamId,
          evalType: config.evalType,
          evalCategory: config.evalCategory,
          evalProvider: config.evalProvider,
          includeAllSubItems: config.includeAllSubItems || false,
          recentCycles: [],
          totalCycles: 0,
          averageSuccess: 0,
          averageFailure: 0,
          totalPrompts: 0,
          createdAt: serverTimestamp(),
          lastUpdated: serverTimestamp(),
        };

        batch.set(evalRef, evalData);
      }

      await batch.commit();
    } catch (error) {
      console.error('Error initializing team evaluations:', error);
      throw error;
    }
  }

  // Get all teams with pagination
  static async getTeams(
    pageSize: number = 20,
    lastDoc?: QueryDocumentSnapshot | null
  ): Promise<{ teams: Team[], lastDoc: QueryDocumentSnapshot | null, hasMore: boolean }> {
    try {
      let teamsQuery = query(
        collection(db, TEAMS_COLLECTION),
        where('isActive', '==', true),
        orderBy('updatedAt', 'desc'),
        limit(pageSize)
      );

      if (lastDoc) {
        teamsQuery = query(
          collection(db, TEAMS_COLLECTION),
          where('isActive', '==', true),
          orderBy('updatedAt', 'desc'),
          startAfter(lastDoc),
          limit(pageSize)
        );
      }

      const snapshot = await getDocs(teamsQuery);
      const teams: Team[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Team));

      const newLastDoc = snapshot.docs[snapshot.docs.length - 1] || null;
      const hasMore = snapshot.docs.length === pageSize;

      return { teams, lastDoc: newLastDoc, hasMore };
    } catch (error) {
      console.error('Error fetching teams:', error);
      throw new Error('Failed to fetch teams');
    }
  }

  // Search teams
  static async searchTeams(filters: TeamSearchFilters): Promise<Team[]> {
    try {
      let teamsQuery = query(
        collection(db, TEAMS_COLLECTION),
        where('isActive', '==', true),
        orderBy('updatedAt', 'desc')
      );

      // Apply filters with proper indexes
      if (filters.representativeId) {
        teamsQuery = query(
          collection(db, TEAMS_COLLECTION),
          where('teamRepresentative', '==', filters.representativeId),
          where('isActive', '==', true),
          orderBy('updatedAt', 'desc')
        );
      }

      const snapshot = await getDocs(teamsQuery);
      let teams: Team[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Team));

      // Client-side filtering for complex queries that don't have indexes yet
      if (filters.query) {
        const searchTerm = filters.query.toLowerCase();
        teams = teams.filter(team =>
          team.teamName.toLowerCase().includes(searchTerm) ||
          team.teamDescription.toLowerCase().includes(searchTerm)
        );
      }

      if (filters.minMembers) {
        teams = teams.filter(team => team.teamMembers.length >= filters.minMembers!);
      }

      if (filters.maxMembers) {
        teams = teams.filter(team => team.teamMembers.length <= filters.maxMembers!);
      }

      return teams;
    } catch (error) {
      console.error('Error searching teams:', error);
      throw new Error('Failed to search teams');
    }
  }

  // Get team by ID
  static async getTeamById(teamId: string): Promise<Team | null> {
    try {
      const teamDoc = await getDoc(doc(db, TEAMS_COLLECTION, teamId));

      if (!teamDoc.exists()) {
        return null;
      }

      return {
        id: teamDoc.id,
        ...teamDoc.data()
      } as Team;
    } catch (error) {
      console.error('Error fetching team:', error);
      throw new Error('Failed to fetch team');
    }
  }

  // Sync board membership to match current team members + representative
  static async syncBoardMembers(teamId: string): Promise<void> {
    try {
      const snap = await getDoc(doc(db, TEAMS_COLLECTION, teamId));
      if (!snap.exists()) return;
      const team = snap.data() as Team;
      if (!team.boardId) return;
      const merged = [...new Set([...team.teamMembers, team.teamRepresentative].filter(Boolean))];
      const boardSnap = await getDoc(doc(db, 'boards', team.boardId));
      if (!boardSnap.exists()) return;
      const boardMembers: string[] = boardSnap.data()?.members ?? [];
      const inSync =
        merged.length === boardMembers.length &&
        merged.every(id => boardMembers.includes(id));
      if (!inSync) {
        await updateDoc(doc(db, 'boards', team.boardId), { members: merged, updatedAt: serverTimestamp() });
      }
    } catch (err) {
      console.error('Failed to sync board members:', err);
    }
  }

  // Update team
  static async updateTeam(teamId: string, updates: UpdateTeamData): Promise<void> {
    try {
      const teamRef = doc(db, TEAMS_COLLECTION, teamId);

      // Read current team before updating so we can compute the board member diff
      let boardId: string | undefined;
      let mergedMembers: string[] | undefined;
      if (updates.teamMembers !== undefined || updates.teamRepresentative !== undefined) {
        const snap = await getDoc(teamRef);
        if (snap.exists()) {
          const current = snap.data() as Team;
          boardId = current.boardId;
          const newMembers = updates.teamMembers ?? current.teamMembers;
          const newRep = updates.teamRepresentative ?? current.teamRepresentative;
          mergedMembers = [...new Set([...newMembers, newRep].filter(Boolean))];
        }
      }

      await updateDoc(teamRef, { ...updates, updatedAt: serverTimestamp() });

      // Keep the team's default board in sync with team membership and ownership
      if (boardId && mergedMembers) {
        try {
          const boardUpdates: Record<string, any> = { members: mergedMembers, updatedAt: serverTimestamp() };
          if (updates.teamRepresentative !== undefined) {
            boardUpdates.createdBy = updates.teamRepresentative;
          }
          await updateDoc(doc(db, 'boards', boardId), boardUpdates);
        } catch (err) {
          console.error('Failed to sync board members after team update:', err);
        }
      }
    } catch (error) {
      console.error('Error updating team:', error);
      throw new Error('Failed to update team');
    }
  }

  static async deleteTeam(teamId: string, boardId?: string): Promise<void> {
    const teamRef = doc(db, TEAMS_COLLECTION, teamId);

    // Resolve boardId if not provided by caller
    if (!boardId) {
      const snap = await getDoc(teamRef);
      boardId = snap.data()?.boardId;
    }

    // Hard-delete the team document — throw the raw Firestore error so the caller sees it
    await deleteDoc(teamRef);

    // Delete associated board (non-fatal)
    if (boardId) {
      try {
        await enhancedBoardService.deleteBoard(boardId);
      } catch (err) {
        console.error('Failed to delete team board:', err);
      }
    }

    // Delete all team tasks (non-fatal)
    try {
      await TeamTaskService.deleteByTeam(teamId);
    } catch (err) {
      console.error('Failed to delete team tasks:', err);
    }

    // Delete teamStats docs (non-fatal)
    try {
      const statsSnap = await getDocs(
        query(collection(db, TEAM_STATS_COLLECTION), where('teamId', '==', teamId))
      );
      if (!statsSnap.empty) {
        const batch = writeBatch(db);
        statsSnap.docs.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      console.error('Failed to delete team stats:', err);
    }
  }

  // Add member to team
  static async addTeamMember(teamId: string, memberId: string): Promise<void> {
    try {
      const teamRef = doc(db, TEAMS_COLLECTION, teamId);
      const teamDoc = await getDoc(teamRef);

      if (!teamDoc.exists()) {
        throw new Error('Team not found');
      }

      const team = teamDoc.data() as Team;
      if (!team.teamMembers.includes(memberId)) {
        const updatedMembers = [...team.teamMembers, memberId];
        await updateDoc(teamRef, {
          teamMembers: updatedMembers,
          updatedAt: serverTimestamp()
        });
        if (team.boardId) {
          const merged = [...new Set([...updatedMembers, team.teamRepresentative].filter(Boolean))];
          await updateDoc(doc(db, 'boards', team.boardId), { members: merged, updatedAt: serverTimestamp() });
        }
      }
    } catch (error) {
      console.error('Error adding team member:', error);
      throw new Error('Failed to add team member');
    }
  }

  // Remove member from team
  static async removeTeamMember(teamId: string, memberId: string): Promise<void> {
    try {
      const teamRef = doc(db, TEAMS_COLLECTION, teamId);
      const teamDoc = await getDoc(teamRef);

      if (!teamDoc.exists()) {
        throw new Error('Team not found');
      }

      const team = teamDoc.data() as Team;
      const updatedMembers = team.teamMembers.filter(id => id !== memberId);

      await updateDoc(teamRef, {
        teamMembers: updatedMembers,
        updatedAt: serverTimestamp()
      });
      if (team.boardId) {
        const merged = [...new Set([...updatedMembers, team.teamRepresentative].filter(Boolean))];
        await updateDoc(doc(db, 'boards', team.boardId), { members: merged, updatedAt: serverTimestamp() });
      }
    } catch (error) {
      console.error('Error removing team member:', error);
      throw new Error('Failed to remove team member');
    }
  }

  // Get team stats
  static async getTeamStats(teamId: string): Promise<TeamStats | null> {
    try {
      const statsQuery = query(
        collection(db, TEAM_STATS_COLLECTION),
        where('teamId', '==', teamId),
        limit(1)
      );

      const snapshot = await getDocs(statsQuery);
      if (snapshot.empty) {
        return null;
      }

      return snapshot.docs[0].data() as TeamStats;
    } catch (error) {
      console.error('Error fetching team stats:', error);
      throw new Error('Failed to fetch team stats');
    }
  }

  // Update team stats
  static async updateTeamStats(teamId: string, stats: Partial<TeamStats>): Promise<void> {
    try {
      const statsQuery = query(
        collection(db, TEAM_STATS_COLLECTION),
        where('teamId', '==', teamId),
        limit(1)
      );

      const snapshot = await getDocs(statsQuery);

      if (snapshot.empty) {
        // Create new stats document
        await addDoc(collection(db, TEAM_STATS_COLLECTION), {
          teamId,
          ...stats,
          lastUpdated: serverTimestamp()
        });
      } else {
        // Update existing stats
        const statsDoc = snapshot.docs[0];
        await updateDoc(statsDoc.ref, {
          ...stats,
          lastUpdated: serverTimestamp()
        });
      }
    } catch (error) {
      console.error('Error updating team stats:', error);
      throw new Error('Failed to update team stats');
    }
  }

  // Get teams for a user (as representative or member)
  static async getUserTeams(userId: string): Promise<Team[]> {
    try {
      // Get teams where user is representative
      const representativeQuery = query(
        collection(db, TEAMS_COLLECTION),
        where('teamRepresentative', '==', userId),
        where('isActive', '==', true),
        orderBy('updatedAt', 'desc')
      );

      // Get teams where user is member
      const memberQuery = query(
        collection(db, TEAMS_COLLECTION),
        where('teamMembers', 'array-contains', userId),
        where('isActive', '==', true),
        orderBy('updatedAt', 'desc')
      );

      const [repSnapshot, memberSnapshot] = await Promise.all([
        getDocs(representativeQuery),
        getDocs(memberQuery)
      ]);

      const repTeams = repSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Team));

      const memberTeams = memberSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Team));

      // Combine and deduplicate
      const allTeams = [...repTeams, ...memberTeams];
      const uniqueTeams = allTeams.filter((team, index, array) =>
        array.findIndex(t => t.id === team.id) === index
      );

      return uniqueTeams;
    } catch (error) {
      console.error('Error fetching user teams:', error);
      throw new Error('Failed to fetch user teams');
    }
  }

  // Batch update team positions
  static async updateTeamPositions(updates: { id: string; position: number }[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const { id, position } of updates) {
        const ref = doc(db, TEAMS_COLLECTION, id);
        batch.update(ref, { position, updatedAt: serverTimestamp() });
      }
      await batch.commit();
    } catch (error) {
      console.error('Error updating team positions:', error);
      throw new Error('Failed to update team positions');
    }
  }

  // Real-time subscription — delivers incremental docChanges after first full load
  static subscribeToTeams(
    callback: (payload: {
      type: 'initial' | 'incremental';
      teams?: Team[];                                              // initial only
      changes?: { kind: 'added' | 'modified' | 'removed'; team: Team }[]; // incremental only
    }) => void,
    filters?: TeamSearchFilters
  ): Unsubscribe {
    const base = [
      collection(db, TEAMS_COLLECTION),
      where('isActive', '==', true),
      orderBy('updatedAt', 'desc'),
    ] as const;

    const teamsQuery = filters?.representativeId
      ? query(collection(db, TEAMS_COLLECTION),
          where('teamRepresentative', '==', filters.representativeId),
          where('isActive', '==', true),
          orderBy('updatedAt', 'desc'))
      : query(...base);

    let isFirst = true;

    return onSnapshot(teamsQuery, { includeMetadataChanges: false }, snap => {
      if (isFirst) {
        isFirst = false;
        callback({
          type: 'initial',
          teams: snap.docs.map(d => ({ id: d.id, ...d.data() } as Team)),
        });
        return;
      }
      const changes = snap.docChanges().map(c => ({
        kind: c.type as 'added' | 'modified' | 'removed',
        team: { id: c.doc.id, ...c.doc.data() } as Team,
      }));
      if (changes.length > 0) callback({ type: 'incremental', changes });
    });
  }

  // Subscribe to single team
  static subscribeToTeam(teamId: string, callback: (team: Team | null) => void): Unsubscribe {
    try {
      const teamRef = doc(db, TEAMS_COLLECTION, teamId);

      return onSnapshot(teamRef, (doc) => {
        if (doc.exists()) {
          callback({
            id: doc.id,
            ...doc.data()
          } as Team);
        } else {
          callback(null);
        }
      });
    } catch (error) {
      console.error('Error subscribing to team:', error);
      throw new Error('Failed to subscribe to team');
    }
  }

  // --- TEAM EVALUATION METHODS ---

  static async getTeamEvaluations(teamId: string) {
    try {
      const teamEvalRef = collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`);
      const snapshot = await getDocs(teamEvalRef);

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...(doc.data() as object)
      })) as any[];
    } catch (error) {
      console.error('Error fetching team evaluations:', error);
      throw new Error('Failed to fetch team evaluations');
    }
  }

  static async createTeamEvaluation(teamId: string, config: any) {
    try {
      const evaluationData = {
        teamId,
        evalType: config.evalType,
        evalCategory: config.evalCategory,
        evalProvider: config.evalProvider,
        includeAllSubItems: config.includeAllSubItems || false,
        recentCycles: [],
        totalCycles: 0,
        averageSuccess: 0,
        averageFailure: 0,
        totalPrompts: 0,
        createdAt: Timestamp.now(),
        lastUpdated: Timestamp.now(),
      };

      const teamEvalRef = collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`);
      const docRef = await addDoc(teamEvalRef, evaluationData);

      // Update team to mark evaluation as allowed
      await this.updateTeam(teamId, {
        allowedTeamEvaluation: true,
        evalConfigs: [config]
      });

      return docRef.id;
    } catch (error) {
      console.error('Error creating team evaluation:', error);
      throw new Error('Failed to create team evaluation');
    }
  }

  static async updateTeamEvaluation(teamId: string, evalType: string, data: any) {
    try {
      const teamEvalRef = collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`);
      const q = query(teamEvalRef, where('evalType', '==', evalType));
      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        await updateDoc(doc.ref, {
          ...data,
          lastUpdated: Timestamp.now()
        });
      }
    } catch (error) {
      console.error('Error updating team evaluation:', error);
      throw new Error('Failed to update team evaluation');
    }
  }

  static async runTeamEvaluation(teamId: string, evalType: string, evalCategory?: string) {
    try {
      // Simulate running an evaluation
      // In a real implementation, this would integrate with your eval system
      const mockResult = {
        cycleId: `cycle_${Date.now()}`,
        success: Math.floor(Math.random() * 40) + 60, // 60-100% success
        failure: Math.floor(Math.random() * 40), // 0-40% failure
        promptCount: Math.floor(Math.random() * 500) + 100, // 100-600 prompts
        timestamp: new Date(),
        teamId,
        evaluationType: evalType,
        evaluationCategory: evalCategory,
        metrics: {
          averageResponseTime: Math.floor(Math.random() * 2000) + 500, // 500-2500ms
          accuracy: Math.floor(Math.random() * 30) + 70, // 70-100%
          efficiency: Math.floor(Math.random() * 40) + 60, // 60-100%
        }
      };

      // Store the cycle result
      const teamEvalRef = collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`);
      const q = query(teamEvalRef, where('evalType', '==', evalType));
      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        const currentData = doc.data();
        const recentCycles = currentData.recentCycles || [];

        await updateDoc(doc.ref, {
          recentCycles: [mockResult, ...recentCycles.slice(0, 9)], // Keep last 10
          totalCycles: (currentData.totalCycles || 0) + 1,
          lastUpdated: Timestamp.now()
        });
      }

      return mockResult;
    } catch (error) {
      console.error('Error running team evaluation:', error);
      throw new Error('Failed to run team evaluation');
    }
  }

  static async deleteTeamEvaluation(teamId: string, evalType: string) {
    try {
      const teamEvalRef = collection(db, `${TEAMS_COLLECTION}/${teamId}/evaluations`);
      const q = query(teamEvalRef, where('evalType', '==', evalType));
      const snapshot = await getDocs(q);

      const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
      await Promise.all(deletePromises);
    } catch (error) {
      console.error('Error deleting team evaluation:', error);
      throw new Error('Failed to delete team evaluation');
    }
  }
}