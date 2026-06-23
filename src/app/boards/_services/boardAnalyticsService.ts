// /boards/_services/boardAnalyticsService.ts
/**
 * PURPOSE: Board-specific analytics data processing
 * FEATURES: Firebase integration for board analytics calculation
 */

import { 
    collection, 
    query, 
    where, 
    getDocs, 
    orderBy,
    Timestamp,
    collectionGroup,
    doc,
    getDoc
  } from 'firebase/firestore';
  import { db } from '../../utils/init-firebase';
  
  interface AnalyticsTimeframe {
    start: Date;
    end: Date;
    period: 'week' | 'month' | 'quarter' | 'year';
  }
  
  class BoardAnalyticsService {
    private BOARDS_COLLECTION = 'boards';
    private TASKS_COLLECTION = 'tasks';
    private LISTS_COLLECTION = 'lists';
  
    async getBoardAnalytics(boardId: string, timeframe: AnalyticsTimeframe) {
      try {
        console.log('📊 Fetching board analytics for:', boardId, timeframe);
  
        // Fetch board details
        const board = await this.getBoardDetails(boardId);
        
        // Fetch lists for this board
        const lists = await this.getBoardLists(boardId);
        
        // Fetch tasks within timeframe
        const tasks = await this.getBoardTasks(boardId, timeframe);
        
        // Fetch all tasks for completion rate calculation
        const allTasks = await this.getAllBoardTasks(boardId);
        
        // Calculate analytics
        const analytics = this.calculateBoardAnalytics(board, lists, tasks, allTasks, timeframe);
        
        console.log('✅ Board analytics calculated:', analytics);
        return analytics;
      } catch (error) {
        console.error('❌ Error fetching board analytics:', error);
        throw new Error('Failed to fetch board analytics');
      }
    }
  
    private async getBoardDetails(boardId: string) {
      const boardRef = doc(db, this.BOARDS_COLLECTION, boardId);
      const boardDoc = await getDoc(boardRef);
      
      if (!boardDoc.exists()) {
        throw new Error('Board not found');
      }
      
      return {
        id: boardDoc.id,
        ...boardDoc.data(),
      };
    }
  
    private async getBoardLists(boardId: string) {
      const listsQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, this.LISTS_COLLECTION),
        orderBy('position', 'asc')
      );
      
      const snapshot = await getDocs(listsQuery);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    }
  
    private async getBoardTasks(boardId: string, timeframe: AnalyticsTimeframe) {
      const tasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, this.TASKS_COLLECTION),
        where('createdAt', '>=', Timestamp.fromDate(timeframe.start)),
        where('createdAt', '<=', Timestamp.fromDate(timeframe.end)),
        orderBy('createdAt', 'desc')
      );
      
      const snapshot = await getDocs(tasksQuery);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    }
  
    private async getAllBoardTasks(boardId: string) {
      const tasksQuery = query(
        collection(db, this.BOARDS_COLLECTION, boardId, this.TASKS_COLLECTION),
        orderBy('createdAt', 'desc')
      );
      
      const snapshot = await getDocs(tasksQuery);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    }
  
    private calculateBoardAnalytics(board: any, lists: any[], tasks: any[], allTasks: any[], timeframe: AnalyticsTimeframe) {
      // Basic metrics
      const totalTasks = allTasks.length;
      const completedTasks = allTasks.filter(task => task.status === 'done' || task.isFullyCompleted).length;
      const overallCompletionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      
      // Period-specific metrics
      const periodTasks = tasks.length;
      const periodCompletedTasks = tasks.filter(task => task.status === 'done' || task.isFullyCompleted).length;
      const periodCompletionRate = periodTasks > 0 ? (periodCompletedTasks / periodTasks) * 100 : 0;
      
      // Trends calculation
      const trends = this.calculateTrends(tasks, timeframe);
      
      // List performance
      const listPerformance = this.calculateListPerformance(lists, allTasks);
      
      // Member activity
      const memberActivity = this.calculateMemberActivity(allTasks, board.members || []);
      
      // Productivity insights
      const productivity = this.calculateProductivityInsights(tasks, timeframe);
  
      return {
        board: {
          id: board.id,
          name: board.name,
          description: board.description,
          memberCount: board.members?.length || 0,
          listCount: lists.length,
        },
        summary: {
          totalTasks,
          completedTasks,
          overallCompletionRate: Math.round(overallCompletionRate * 100) / 100,
          periodTasks,
          periodCompletedTasks,
          periodCompletionRate: Math.round(periodCompletionRate * 100) / 100,
        },
        trends,
        listPerformance,
        memberActivity,
        productivity,
        timeframe,
      };
    }
  
    private calculateTrends(tasks: any[], timeframe: AnalyticsTimeframe) {
      const trends = [];
      const daysDiff = Math.ceil((timeframe.end.getTime() - timeframe.start.getTime()) / (1000 * 60 * 60 * 24));
      
      for (let i = 0; i < daysDiff; i++) {
        const date = new Date(timeframe.start);
        date.setDate(date.getDate() + i);
        
        const dayTasks = tasks.filter(task => {
          const taskDate = task.createdAt?.toDate?.() || new Date(task.createdAt);
          return taskDate.toDateString() === date.toDateString();
        });
        
        const dayCompletedTasks = dayTasks.filter(task => task.status === 'done' || task.isFullyCompleted);
        
        trends.push({
          date: date.toISOString().split('T')[0],
          tasksCreated: dayTasks.length,
          tasksCompleted: dayCompletedTasks.length,
          completionRate: dayTasks.length > 0 ? (dayCompletedTasks.length / dayTasks.length) * 100 : 0,
        });
      }
      
      return trends;
    }
  
    private calculateListPerformance(lists: any[], tasks: any[]) {
      return lists.map(list => {
        const listTasks = tasks.filter(task => task.listId === list.id);
        const completedTasks = listTasks.filter(task => task.status === 'done' || task.isFullyCompleted);
        const completionRate = listTasks.length > 0 ? (completedTasks.length / listTasks.length) * 100 : 0;
        
        return {
          id: list.id,
          name: list.name,
          totalTasks: listTasks.length,
          completedTasks: completedTasks.length,
          completionRate: Math.round(completionRate * 100) / 100,
          averageTasksPerDay: this.calculateAverageTasksPerDay(listTasks),
        };
      }).sort((a, b) => b.completionRate - a.completionRate);
    }
  
    private calculateMemberActivity(tasks: any[], members: string[]) {
      const memberStats = new Map();
      
      // Initialize member stats
      members.forEach(memberId => {
        memberStats.set(memberId, {
          userId: memberId,
          tasksAssigned: 0,
          tasksCompleted: 0,
          completionRate: 0,
          averageCompletionTime: 0,
        });
      });
      
      // Calculate from tasks
      tasks.forEach(task => {
        if (task.assignedTo && Array.isArray(task.assignedTo)) {
          task.assignedTo.forEach((userId: string) => {
            if (memberStats.has(userId)) {
              const stats = memberStats.get(userId);
              stats.tasksAssigned++;
              
              if (task.status === 'done' || task.isFullyCompleted) {
                stats.tasksCompleted++;
              }
            }
          });
        }
      });
      
      // Calculate completion rates
      return Array.from(memberStats.values()).map(stats => ({
        ...stats,
        completionRate: stats.tasksAssigned > 0 ? Math.round((stats.tasksCompleted / stats.tasksAssigned) * 10000) / 100 : 0,
      })).sort((a, b) => b.completionRate - a.completionRate);
    }
  
    private calculateProductivityInsights(tasks: any[], timeframe: AnalyticsTimeframe) {
      const totalDays = Math.ceil((timeframe.end.getTime() - timeframe.start.getTime()) / (1000 * 60 * 60 * 24));
      const averageTasksPerDay = totalDays > 0 ? tasks.length / totalDays : 0;
      
      // Find most productive day
      const dailyStats = new Map();
      tasks.forEach(task => {
        const date = task.createdAt?.toDate?.() || new Date(task.createdAt);
        const dateStr = date.toDateString();
        
        if (!dailyStats.has(dateStr)) {
          dailyStats.set(dateStr, 0);
        }
        dailyStats.set(dateStr, dailyStats.get(dateStr) + 1);
      });
      
      const mostProductiveDay = Array.from(dailyStats.entries())
        .sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
      
      return {
        averageTasksPerDay: Math.round(averageTasksPerDay * 100) / 100,
        mostProductiveDay,
        totalDaysTracked: totalDays,
        taskVelocity: this.calculateTaskVelocity(tasks),
      };
    }
  
    private calculateAverageTasksPerDay(tasks: any[]) {
      if (tasks.length === 0) return 0;
      
      const dates = new Set();
      tasks.forEach(task => {
        const date = task.createdAt?.toDate?.() || new Date(task.createdAt);
        dates.add(date.toDateString());
      });
      
      return dates.size > 0 ? Math.round((tasks.length / dates.size) * 100) / 100 : 0;
    }
  
    private calculateTaskVelocity(tasks: any[]) {
      const completedTasks = tasks.filter(task => task.status === 'done' || task.isFullyCompleted);
      
      if (completedTasks.length === 0) return 0;
      
      const totalCompletionTime = completedTasks.reduce((sum, task) => {
        const createdAt = task.createdAt?.toDate?.() || new Date(task.createdAt);
        const completedAt = task.completedAt?.toDate?.() || new Date();
        const days = Math.ceil((completedAt.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
        return sum + Math.max(days, 1);
      }, 0);
      
      return Math.round((totalCompletionTime / completedTasks.length) * 100) / 100;
    }
  }
  
  export const boardAnalyticsService = new BoardAnalyticsService();
  