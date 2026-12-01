import { fileURLToPath } from 'node:url';
import { setupLocal } from './local-env.mjs';

export async function seedLocal() {
  const env = await setupLocal();
  Object.assign(process.env, env);
  // Import AFTER validating the demo project and loopback transport configuration.
  const { initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getDatabase } = await import('firebase-admin/database');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  const app = initializeApp({
    projectId: env.FIREBASE_PROJECT_ID, databaseURL: env.FIREBASE_DATABASE_URL,
  }, `seed-${Date.now()}`);
  try {
    const auth = getAuth(app);
    const database = getDatabase(app);
    const firestore = getFirestore(app);
    const now = Timestamp.now();
    const users = [
      { id: 'demo-admin', name: 'Alex Morgan', email: 'admin@example.test', type: 'ADMIN' },
      { id: 'demo-member', name: 'Sam Rivera', email: 'member@example.test', type: 'In-House Team' },
      { id: 'demo-lead', name: 'Taylor Chen', email: 'lead@example.test', type: 'In-House Team TL' },
    ];
    for (const user of users) {
      let account;
      try { account = await auth.getUser(user.id); }
      catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        account = await auth.createUser({ uid: user.id, email: user.email, displayName: user.name, password: 'NexusLocalOnly!2026', emailVerified: true });
      }
      if (account.email !== user.email) throw new Error(`Seed identity collision: ${user.id}`);
      const invitationRef = database.ref(`invitedUsers/${user.id}`);
      // Replay never overwrites role edits, profiles, tasks or other local work.
      await invitationRef.transaction(current => current || {
        email: user.email, name: user.name, type: user.type, access: 'Forum', status: 'Invited',
        firebaseUid: user.id, enabled: true, project: 'Fictional sandbox', profileImage: '',
        invitedAt: new Date().toISOString().slice(0, 10), joiningdate: '-', isOnline: false, lastSeen: 0,
      });
    }
    const add = async (path, data) => {
      try { await firestore.doc(path).create(data); }
      catch (error) { if (error.code !== 6 && error.code !== 'already-exists') throw error; }
    };
    const board = 'demo-workspace';
    const adminId = 'demo-admin';
    const settings = {
      allowComments: true, allowFileUploads: true, allowLinkPreviews: false, maxFileSize: 20,
      allowedFileTypes: ['image/png', 'image/jpeg', 'application/pdf', 'text/plain'],
      emailNotifications: false, autoArchiveCompleted: false, enableTimeTracking: true,
      requireCompletionNotes: false, trackProductivityMetrics: true,
    };
    await add(`boards/${board}`, {
      name: 'Sandbox launch', description: 'Fictional onboarding board. Create, assign and complete real local tasks.',
      members: users.map(user => user.id), createdBy: adminId, createdAt: now, updatedAt: now,
      isDefault: false, settings, totalTasks: 3, completedTasks: 1, activeMembers: 3, productivityScore: 33,
    });
    const lists = [{ id: 'todo', name: 'To Do', color: '#94a3b8' }, { id: 'doing', name: 'In Progress', color: '#fbbf24' }, { id: 'done', name: 'Done', color: '#34d399' }];
    for (const [position, list] of lists.entries()) {
      await add(`boards/${board}/lists/${list.id}`, { boardId: board, name: list.name, color: list.color, position, createdAt: now, updatedAt: now, archived: false });
    }
    const tasks = [
      { id: 'read-guide', title: 'Read the system-design guide', listId: 'todo', status: 'todo', assignedTo: ['demo-member'] },
      { id: 'check-workflow', title: 'Try a task and comment workflow', listId: 'doing', status: 'in-progress', assignedTo: ['demo-admin', 'demo-member'] },
      { id: 'isolate-data', title: 'Use isolated fictional data', listId: 'done', status: 'done', assignedTo: ['demo-admin'] },
    ];
    for (const [position, task] of tasks.entries()) {
      const { id, ...data } = task;
      await add(`boards/${board}/tasks/${id}`, {
        ...data, boardId: board, description: 'This is editable demo data, not a record from a real organisation.',
        priority: 'medium', position, createdBy: adminId, createdAt: now, updatedAt: now,
        tags: ['sandbox'], links: [], linkPreviews: [], attachments: [],
        completions: task.status === 'done' ? [{ userId: adminId, completedAt: now, timeSpentDays: 1 }] : [],
        isFullyCompleted: task.status === 'done', statusHistory: [], assignmentHistory: [],
      });
    }
    await add('teams/demo-team', {
      teamName: 'Sandbox team', teamDescription: 'Fictional team for exploring Nexus.',
      teamRepresentative: 'demo-lead', teamMembers: ['demo-member', adminId],
      createdBy: adminId, createdAt: now, updatedAt: now, isActive: true, position: 0,
      boardId: board, boards: [board], allowedTeamEvaluation: false, evalConfigs: [],
      metadata: { color: '#fdba74', iconName: 'Users', tags: ['sandbox'] },
    });
    await add('teamStats/demo-team', {
      teamId: 'demo-team', totalMembers: 3, activeMembers: 3, onlineMembers: 0,
      dailyProduction: 0, weeklyProduction: 0, monthlyProduction: 0, averageProductionTime: 0, lastUpdated: now,
    });
    const roles = ['ADMIN', 'General Agents', 'In-House Team', 'In-House Team TL', 'Domain Expert', 'Domain Expert TL', 'Agent Trainer', 'Agent Trainer TL'];
    const permissions = { read: roles, write: roles, update: ['ADMIN'], delete: ['ADMIN'], moderate: ['ADMIN'] };
    await add('forumshift/sandbox', {
      categoryId: 'sandbox', CatID: 'sandbox', name: 'Sandbox discussions', categoryName: 'Sandbox discussions', displayName: 'Sandbox discussions',
      description: 'Fictional local discussions for learning the application.', position: 0, isActive: true,
      accessLevel: 'public', permissions, createdBy: adminId, createdAt: now, updatedAt: now,
      stats: { forumsCount: 1, totalPosts: 1, totalReplies: 0 },
      forums: { general: {
        id: 'general', title: 'General', description: 'Explore posts and replies.', subID: 'sandbox',
        isActive: true, order: 0, accessLevel: 'public', permissions, requiresModeration: false,
        createdBy: adminId, createdAt: now, updatedAt: now,
        stats: { postsCount: 1, repliesCount: 0, lastPostId: 'welcome', lastPostAuthorName: 'Alex Morgan' },
        icon: { iconName: 'FiMessageSquare', color: '#fdba74' },
      } },
    });
    await add('postshift/welcome', {
      postId: 'welcome', authorId: adminId, authorName: 'Alex Morgan', title: 'Welcome to your local Nexus',
      description: 'A safe place to explore how the platform works.', content: '<p>All accounts and records in this sandbox are fictional. Try creating a post, replying, or opening the task board.</p>',
      categoryId: 'sandbox', forumId: 'general', status: 'published', createdAt: now, updatedAt: now, publishedAt: now,
      privacy: { isPrivate: false, sharedWith: [] }, moderation: { moderatorApproved: true, isUnderReview: false },
      stats: { likesCount: 0, viewsCount: 0, repliesCount: 0 }, likes: {}, views: { count: 0, viewedBy: {} },
      tags: ['sandbox'], priority: 'Low', isEdited: false, isPinned: false, isLocked: false,
    });
    await database.ref('categories/sandbox').transaction(current => current || {
      CatID: 'sandbox', name: 'Legacy sandbox', createdBy: adminId,
      forums: { general: { title: 'General discussion', description: 'Legacy Realtime Database forum.', SubID: 'general' } },
    });
    await database.ref('post/sandbox/general/welcome').transaction(current => current || {
      userID: adminId, userType: 'ADMIN', username: 'Alex Morgan', title: 'Welcome to the legacy forum',
      description: '<p>This local post demonstrates the original RTDB implementation.</p>', timestamp: Date.now(),
      CatID: 'sandbox', SubID: 'general', Priority: 'Low', views: { count: 0 }, status: 'published',
    });
    await add('Evals/Tool based', {
      'Demo tools': { 'nexus-demo': {
        id: 'nexus-demo', name: 'Fictional workflow evaluation', description: 'Seeded example metrics, not measured performance.',
        recentEvalCycles: [
          { id: 'demo-20261120', success: 70, failure: 30, promptCount: 100 },
          { id: 'demo-20261127', success: 85, failure: 15, promptCount: 100 },
        ], features: { onboarding: { id: 'onboarding', name: 'Onboarding', evalData: [{ cycleId: 'demo-20261127', success: 85, failure: 15, promptCount: 100 }] } },
      } },
    });
    console.log('Fictional sandbox seed ready (create-if-missing; existing work preserved).');
  } finally { await deleteApp(app); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await seedLocal();
