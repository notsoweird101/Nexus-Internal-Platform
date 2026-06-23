import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import { getCache, setCache, invalidateCache } from '../utils/cacheManager';

import {
  InvitedUsersData, UserProfile, InvitedUser, UserPresence, PresenceData
} from '../types/user.types';

import {
  getDatabase, ref, onValue, onDisconnect, set as firebaseSet, off
} from 'firebase/database';

interface UserDataStoreState {
  invitedUsers: InvitedUsersData | null;
  userProfiles: Record<string, UserProfile>;
  presenceData: PresenceData;
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  isSubscriptionActive: boolean;
  isPresenceActive: boolean;
  cacheStatus: 'fresh' | 'stale' | 'loading';
  initialized: boolean;
}

interface UserDataStore extends UserDataStoreState {
  ensureUserDataInitialized: () => Promise<void>;
  startUserDataSubscription: () => void;
  stopUserDataSubscription: () => void;
  initializePresenceTracking: (userId: string) => void;
  stopPresenceTracking: () => void;
  updateUserActivity: (userId: string) => void;
  getUser: (userId: string) => UserProfile | null;
  getUsersByIds: (userIds: string[]) => UserProfile[];
  getAllUsers: () => UserProfile[];
  searchUsers: (query: string) => UserProfile[];
  getUserBoards: (userId: string) => string[];
  getUserTeamMembers: (userId: string) => string[];
  isUserOnline: (userId: string) => boolean;
  getUserLastSeen: (userId: string) => Date | null;
  getOnlineUsers: () => UserProfile[];
  getUserPresence: (userId: string) => UserPresence | null;
  refreshUserData: () => Promise<void>;
  clearUserDataCache: () => Promise<void>;
  transformInvitedUsersToProfiles: (invitedUsers: InvitedUsersData) => Record<string, UserProfile>;
  fetchUserDataFromFirebase: () => Promise<InvitedUsersData | null>;
  debugUserDataState: () => any;
}

// --- Firebase Listener Fix ---
let userDataListenerRef: ReturnType<typeof ref> | null = null;
let userDataListenerCallback: ((snapshot: any) => void) | null = null;
let presenceSubscription: (() => void) | null = null;
let connectionRef: (() => void) | null = null;
let presenceActivityInterval: NodeJS.Timeout | null = null;
let isUserDataInitialized = false;
let currentUserId: string | null = null;
let lastInitCall: number | null = null;
let updateTimeout: NodeJS.Timeout;

const initialState: UserDataStoreState = {
  invitedUsers: null,
  userProfiles: {},
  presenceData: {},
  loading: true,
  error: null,
  lastUpdated: null,
  isSubscriptionActive: false,
  isPresenceActive: false,
  cacheStatus: 'loading',
  initialized: false,
};

export const useUserDataStore = create<UserDataStore>()(
  devtools(
    persist(
      subscribeWithSelector(
        immer((set, get) => ({
          ...initialState,

          // --- USER DATA INIT & FIREBASE ---
          ensureUserDataInitialized: async () => {
            const now = Date.now();
            if (lastInitCall && (now - lastInitCall) < 1000) return;
            lastInitCall = now;
            const { isSubscriptionActive, loading, initialized } = get();
            if (initialized && isSubscriptionActive && !loading) return;
            if (loading) {
              const lastUpdate = get().lastUpdated?.getTime() || 0;
              if ((now - lastUpdate) < 10000) return;
            }
            try {
              set(state => {
                state.loading = true;
                state.error = null;
                state.cacheStatus = 'loading';
              });
              const cacheKey = 'globalInvitedUsers';
              const cachedUserData = await getCache(cacheKey);
              if (cachedUserData) {
                const userProfiles = get().transformInvitedUsersToProfiles(cachedUserData);
                set(state => {
                  state.invitedUsers = cachedUserData;
                  state.userProfiles = userProfiles;
                  state.loading = false;
                  state.initialized = true;
                  state.cacheStatus = 'fresh';
                  state.lastUpdated = new Date();
                });
                get().startUserDataSubscription();
                const userId = getCurrentUserId();
                if (userId) get().initializePresenceTracking(userId);
                isUserDataInitialized = true;
                return;
              }
              const freshData = await get().fetchUserDataFromFirebase();
              if (freshData) {
                const userProfiles = get().transformInvitedUsersToProfiles(freshData);
                set(state => {
                  state.invitedUsers = freshData;
                  state.userProfiles = userProfiles;
                  state.loading = false;
                  state.initialized = true;
                  state.error = null;
                  state.cacheStatus = 'fresh';
                  state.lastUpdated = new Date();
                });
                await setCache(cacheKey, freshData, 15 * 60 * 1000);
                get().startUserDataSubscription();
                const userId = getCurrentUserId();
                if (userId) get().initializePresenceTracking(userId);
                isUserDataInitialized = true;
              }
            } catch (error) {
              console.error('❌ USER DATA: Initialization failed:', error);
              set(state => {
                state.error = error instanceof Error ? error.message : 'Failed to load user data';
                state.loading = false;
                state.cacheStatus = 'stale';
                state.lastUpdated = new Date();
              });
            }
          },

          fetchUserDataFromFirebase: async () => {
            return new Promise((resolve, reject) => {
              try {
                const db = getDatabase();
                const invitedUsersRef = ref(db, 'invitedUsers');
                onValue(invitedUsersRef, snapshot => {
                  if (snapshot.exists()) resolve(snapshot.val() as InvitedUsersData);
                  else resolve({});
                }, reject, { onlyOnce: true });
              } catch (error) {
                reject(error);
              }
            });
          },

          transformInvitedUsersToProfiles: (invitedUsers: InvitedUsersData) => {
            const profiles: Record<string, UserProfile> = {};
            const { presenceData } = get();
            Object.entries(invitedUsers).forEach(([userId, userData]: [string, InvitedUser]) => {
              const presence = presenceData[userId];
              profiles[userId] = {
                id: userId,
                name: userData.name || 'Unknown User',
                email: userData.email,
                profileImage: userData.profileImage ?? '',
                type: userData.type,
                project: userData.project || '',
                boards: userData.boards || [],
                teamMembers: userData.teamMembers || [],
                isOnline: presence ? presence.state === 'online' : !!userData.isOnline,
                lastSeen: presence?.timestamp ? new Date(presence.timestamp)
                  : (userData.lastSeen ? new Date(userData.lastSeen) : undefined),
                status: userData.status || 'Invited',
                lastActivity: presence?.lastActivity ? new Date(presence.lastActivity)
                  : (userData.lastActivity ? new Date(userData.lastActivity) : undefined),
                deviceInfo: userData.deviceInfo
              };
            });
            return profiles;
          },

          // --- FIXED LISTENER CODE ---
          startUserDataSubscription: () => {
            // Remove old listener
            if (userDataListenerRef && userDataListenerCallback) {
              off(userDataListenerRef, 'value', userDataListenerCallback);
              userDataListenerRef = null;
              userDataListenerCallback = null;
            }
            try {
              const db = getDatabase();
              const invitedUsersRef = ref(db, 'invitedUsers');

              // Save ref
              userDataListenerRef = invitedUsersRef;

              // Define callback and save reference for cleanup
              userDataListenerCallback = async (snapshot) => {
                clearTimeout(updateTimeout);
                updateTimeout = setTimeout(async () => {
                  if (snapshot.exists()) {
                    const freshData = snapshot.val() as InvitedUsersData;
                    const currentUserId = getCurrentUserId();

                    // RBAC update logic (unchanged)
                    if (currentUserId && freshData[currentUserId]) {
                      const newUserType = freshData[currentUserId].type;
                      const currentUserProfile = get().userProfiles[currentUserId];

                      if (currentUserProfile && newUserType !== currentUserProfile.type) {
                        console.log('🔥 USER TYPE CHANGED:', currentUserProfile.type, '->', newUserType);
                        try {
                          const { useRBACStore } = await import('./rbac-store');
                          const { updateUserPermissions } = useRBACStore.getState();
                          updateUserPermissions(newUserType as any);
                          window.dispatchEvent(new CustomEvent('userTypeChanged', {
           detail: { oldType: currentUserProfile.type, newType: newUserType }
                          }));
                          console.log('✅ RBAC: Permissions updated immediately for', newUserType);
                        } catch (error) {
                          console.error('❌ Failed to update RBAC on type change:', error);
                        }
                      }
                    }

                    const userProfiles = get().transformInvitedUsersToProfiles(freshData);
                    set(state => {
                      state.invitedUsers = freshData;
                      state.userProfiles = userProfiles;
                      state.lastUpdated = new Date();
                      state.error = null;
                      state.cacheStatus = 'fresh';
                    });
                    setCache('globalInvitedUsers', freshData, 15 * 60 * 1000).catch(console.warn);
                  } else {
                    set(state => {
                      state.invitedUsers = {};
                      state.userProfiles = {};
                      state.lastUpdated = new Date();
                    });
                  }
                }, 300);
              };

              // Attach new listener
              onValue(invitedUsersRef, userDataListenerCallback);

              set(state => {
                state.isSubscriptionActive = true;
              });
            } catch (error) {
              console.error('❌ USER DATA SUB: Failed to start subscription:', error);
            }
          },

          stopUserDataSubscription: () => {
            if (userDataListenerRef && userDataListenerCallback) {
              off(userDataListenerRef, 'value', userDataListenerCallback);
              userDataListenerRef = null;
              userDataListenerCallback = null;
            }
            isUserDataInitialized = false;
            set(state => {
              state.isSubscriptionActive = false;
            });
          },

          // --- PRESENCE MANAGEMENT (unchanged) ---
          initializePresenceTracking: (userId: string) => {
            if (currentUserId === userId && presenceSubscription) return;
            if (presenceActivityInterval) {
              clearInterval(presenceActivityInterval);
              presenceActivityInterval = null;
            }
            if (connectionRef) {
              connectionRef();
              connectionRef = null;
            }
            currentUserId = userId;
            const db = getDatabase();
            const userPresenceRef = ref(db, `presence/${userId}`);
            const initialPresenceData: UserPresence = {
              state: 'online',
              timestamp: Date.now(),
              deviceId: generateDeviceId(),
              browser: getBrowserInfo(),
              lastActivity: Date.now()
            };
            firebaseSet(userPresenceRef, initialPresenceData).catch(console.error);
            const connectedRef = ref(db, '.info/connected');
            connectionRef = onValue(connectedRef, snapshot => {
              if (snapshot.val() === true) {
                const onlinePresenceData: UserPresence = {
                  state: 'online',
                  timestamp: Date.now(),
                  deviceId: generateDeviceId(),
                  browser: getBrowserInfo(),
                  lastActivity: Date.now()
                };
                firebaseSet(userPresenceRef, onlinePresenceData);
                onDisconnect(userPresenceRef).set({
                  state: 'offline',
                  timestamp: Date.now(),
                  deviceId: generateDeviceId(),
                  browser: getBrowserInfo(),
                  lastActivity: Date.now()
                });
              }
            });
            if (presenceSubscription) presenceSubscription();
            const presenceRef = ref(db, 'presence');
            let presenceUpdateTimeout: NodeJS.Timeout;
            presenceSubscription = onValue(presenceRef, snapshot => {
              clearTimeout(presenceUpdateTimeout);
              presenceUpdateTimeout = setTimeout(() => {
                const presenceData = snapshot.val() || {};
                set(state => {
                  state.presenceData = presenceData;
                  Object.keys(state.userProfiles).forEach(uid => {
                    const presence = presenceData[uid];
                    if (presence) {
                      state.userProfiles[uid].isOnline = presence.state === 'online';
                      state.userProfiles[uid].lastSeen = presence.timestamp ? new Date(presence.timestamp) : undefined;
                      state.userProfiles[uid].lastActivity = presence.lastActivity ? new Date(presence.lastActivity) : undefined;
                    } else {
                      state.userProfiles[uid].isOnline = false;
                      state.userProfiles[uid].lastSeen = undefined;
                      state.userProfiles[uid].lastActivity = undefined;
                    }
                  });
                });
              }, 200);
            });
            set(state => {
              state.isPresenceActive = true;
            });
            presenceActivityInterval = setInterval(() => {
              if (currentUserId === userId) {
                get().updateUserActivity(userId);
              }
            }, 60000);
          },

          updateUserActivity: (userId: string) => {
            const db = getDatabase();
            const userPresenceRef = ref(db, `presence/${userId}`);
            const presenceData = {
              state: 'online',
              timestamp: Date.now(),
              deviceId: generateDeviceId(),
              browser: getBrowserInfo(),
              lastActivity: Date.now()
            };
            firebaseSet(userPresenceRef, presenceData).catch(console.error);
          },

          stopPresenceTracking: () => {
            if (presenceSubscription) {
              presenceSubscription();
              presenceSubscription = null;
            }
            if (connectionRef) {
              connectionRef();
              connectionRef = null;
            }
            if (presenceActivityInterval) {
              clearInterval(presenceActivityInterval);
              presenceActivityInterval = null;
            }
            if (currentUserId) {
              const db = getDatabase();
              const userPresenceRef = ref(db, `presence/${currentUserId}`);
              firebaseSet(userPresenceRef, {
                state: 'offline',
                timestamp: Date.now(),
                deviceId: generateDeviceId(),
                browser: getBrowserInfo(),
                lastActivity: Date.now()
              }).catch(console.error);
            }
            currentUserId = null;
            set(state => {
              state.isPresenceActive = false;
              state.presenceData = {};
            });
          },

          // --- DATA ACCESS & UTILITY METHODS (unchanged) ---
          getUser: (userId: string) => get().userProfiles[userId] || null,
          getUsersByIds: (userIds: string[]) => userIds.map(id => get().userProfiles[id]).filter(Boolean),
          getAllUsers: () => Object.values(get().userProfiles),
          searchUsers: (query: string) =>
            Object.values(get().userProfiles).filter(user =>
              user.name.toLowerCase().includes(query.toLowerCase()) ||
              user.email.toLowerCase().includes(query.toLowerCase()) ||
              user.project.toLowerCase().includes(query.toLowerCase())
            ),
          getUserBoards: (userId: string) => get().userProfiles[userId]?.boards || [],
          getUserTeamMembers: (userId: string) => get().userProfiles[userId]?.teamMembers || [],
          isUserOnline: (userId: string) => {
            const presence = get().presenceData[userId];
            return presence?.state === 'online' || false;
          },
          getUserLastSeen: (userId: string) => {
            const presence = get().presenceData[userId];
            if (presence?.timestamp) return new Date(presence.timestamp);
            const user = get().userProfiles[userId];
            return user?.lastSeen || null;
          },
          getOnlineUsers: () =>
            Object.values(get().userProfiles).filter(u => u.isOnline),
          getUserPresence: (userId: string) => get().presenceData[userId] || null,

          refreshUserData: async () => {
            await invalidateCache('globalInvitedUsers');
            set(state => {
              state.invitedUsers = null;
              state.userProfiles = {};
              state.isSubscriptionActive = false;
              state.initialized = false;
              state.lastUpdated = null;
            });
            get().stopUserDataSubscription();
            await get().ensureUserDataInitialized();
          },

          clearUserDataCache: async () => {
            await invalidateCache('globalInvitedUsers');
            set(state => {
              state.invitedUsers = null;
              state.userProfiles = {};
              state.lastUpdated = null;
            });
          },

          debugUserDataState: () => {
            const state = get();
            const debugInfo = {
              totalUsers: Object.keys(state.userProfiles).length,
              onlineUsers: state.getAllUsers().filter(u => u.isOnline).length,
              subscriptionActive: state.isSubscriptionActive,
              presenceActive: state.isPresenceActive,
              initialized: state.initialized,
              lastUpdated: state.lastUpdated,
              cacheStatus: state.cacheStatus,
              loading: state.loading,
              error: state.error,
              currentUserId: currentUserId?.slice(-4)
            };
            console.log('🔍 USER DATA DEBUG:', debugInfo);
            return debugInfo;
          }
        }))
      ),
      { name: 'user-data-store', version: 1, partialize: () => ({}) }
    ),
    { name: 'user-data-store', enabled: process.env.NODE_ENV === 'development' }
  )
);

// --- HELPERS ---
function getCurrentUserId(): string | null {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('userID') || localStorage.getItem('userAutoID') || null;
  }
  return null;
}

function generateDeviceId(): string {
  if (typeof window !== 'undefined') {
    let deviceId = localStorage.getItem('deviceId');
    if (!deviceId) {
      deviceId = 'device_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('deviceId', deviceId);
    }
    return deviceId;
  }
  return 'server_device';
}

function getBrowserInfo(): string {
  if (typeof window !== 'undefined' && window.navigator) {
    const userAgent = window.navigator.userAgent;
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    return 'Unknown';
  }
  return 'Server';
}

// --- SELECTORS ---
export const useUserData = () => useUserDataStore(state => state.invitedUsers);
export const useUserProfiles = () => useUserDataStore(state => state.userProfiles);
export const useUserDataLoading = () => useUserDataStore(state => state.loading);
export const useUserDataError = () => useUserDataStore(state => state.error);
export const useGetUser = () => useUserDataStore(state => state.getUser);
export const useGetUsersByIds = () => useUserDataStore(state => state.getUsersByIds);
export const useSearchUsers = () => useUserDataStore(state => state.searchUsers);
export const useIsUserOnline = () => useUserDataStore(state => state.isUserOnline);
export const useGetOnlineUsers = () => useUserDataStore(state => state.getOnlineUsers);
export const useEnsureUserDataInitialized = () => useUserDataStore(state => state.ensureUserDataInitialized);
