// "use client";

// import { useEffect, useRef } from 'react';
// import { onValue, ref } from 'firebase/database';
// import { database } from '@/app/utils/init-firebase';
// import { useServerSession } from '@/app/_providers/SessionClientProvider';

// const updateUserSession = async (userId: string, updates: any) => {
//   try {
//     const response = await fetch('/api/session/update', {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify({ userId, updates }),
//     });
    
//     if (!response.ok) {
//       throw new Error('Failed to update session');
//     }
    
//     console.log('✅ Server session updated successfully for user:', userId);
//     return true;
//   } catch (error) {
//     console.error('❌ Failed to update server session:', error);
//     return false;
//   }
// };

// const showUserNotification = (message: string, type: 'success' | 'info' | 'warning' = 'info') => {
//   if (typeof window === 'undefined') return;

//   const notification = document.createElement('div');
//   notification.textContent = message;
  
//   const colors = {
//     success: '#10b981',
//     info: '#3b82f6', 
//     warning: '#f59e0b'
//   };
  
//   notification.style.cssText = `
//     position: fixed; 
//     top: 20px; 
//     right: 20px; 
//     background: ${colors[type]}; 
//     color: white; 
//     padding: 12px 16px; 
//     border-radius: 8px; 
//     z-index: 9999;
//     font-family: system-ui, sans-serif;
//     font-size: 14px;
//     box-shadow: 0 4px 12px rgba(0,0,0,0.15);
//     max-width: 300px;
//     word-wrap: break-word;
//   `;
  
//   document.body.appendChild(notification);
  
//   setTimeout(() => {
//     if (document.body.contains(notification)) {
//       document.body.removeChild(notification);
//     }
//   }, 5000);
// };

// const updateClientStores = async (userId: string, changes: any, oldData: any) => {
//   try {
//     // Update RBAC store if user type changed
//     if (changes.userType) {
//       console.log('🔐 SESSION SYNC: Updating RBAC store with new user type:', changes.userType);
      
//       const { useRBACStore } = await import('../stores/rbac-store');
//       const rbacStore = useRBACStore.getState();
      
//       // Reset and reinitialize RBAC with new user type
//       rbacStore.resetRBAC();
//       rbacStore.initializeRBAC(
//         userId,
//         changes.userType.toUpperCase() as any,
//         [], // Will be enhanced with Firebase data
//         []
//       );
      
//       // Enhance with Firebase data after initialization
//       setTimeout(async () => {
//         try {
//           const { useUserDataStore } = await import('../stores/user-data-store');
//           const getUser = useUserDataStore.getState().getUser;
//           const globalUserData = getUser(userId);
          
//           if (globalUserData) {
//             rbacStore.updateUserPermissions(
//               changes.userType.toUpperCase() as any, // Use new user type
//               globalUserData.teamMembers || [],
//               globalUserData.boards || []
//             );
//             console.log('✅ SESSION SYNC: RBAC enhanced with Firebase data');
//           }
//         } catch (error) {
//           console.error('❌ SESSION SYNC: Failed to enhance RBAC with Firebase data:', error);
//         }
//       }, 1000);
      
//       console.log('✅ SESSION SYNC: RBAC store updated successfully');
      
//       // Dispatch custom events for components to listen
//       window.dispatchEvent(new CustomEvent('userTypeChanged', {
//         detail: { 
//           oldType: oldData.userType, 
//           newType: changes.userType,
//           userId: userId
//         }
//       }));
//     }

//     // Update other stores as needed
//     if (changes.access) {
//       console.log('🔑 SESSION SYNC: Access level changed:', changes.access);
      
//       window.dispatchEvent(new CustomEvent('userAccessChanged', {
//         detail: { 
//           oldAccess: oldData.access, 
//           newAccess: changes.access,
//           userId: userId
//         }
//       }));
//     }

//     if (changes.name) {
//       console.log('👤 SESSION SYNC: Name changed:', changes.name);
      
//       window.dispatchEvent(new CustomEvent('userNameChanged', {
//         detail: { 
//           oldName: oldData.name, 
//           newName: changes.name,
//           userId: userId
//         }
//       }));
//     }

//     // Dispatch general user data update event
//     window.dispatchEvent(new CustomEvent('userDataUpdated', {
//       detail: { 
//         userId: userId,
//         changes: changes,
//         oldData: oldData
//       }
//     }));

//     console.log('✅ SESSION SYNC: All client stores updated successfully');
    
//   } catch (error) {
//     console.error('❌ SESSION SYNC: Failed to update client stores:', error);
//     throw error;
//   }
// };

// export function useSessionSync() {
//   const { session, isAuthenticated } = useServerSession();
//   const previousDataRef = useRef<any>(null);
//   const isUpdatingRef = useRef(false);

//   useEffect(() => {
//     if (!isAuthenticated || !session?.userId) {
//       console.log('🔄 SESSION SYNC: No authenticated session, skipping sync setup');
//       return;
//     }

//     const userId = session.userId;
//     console.log('🔄 SESSION SYNC: Setting up Firebase listener for user:', userId);

//     const userRef = ref(database, `invitedUsers/${userId}`);

//     const unsubscribe = onValue(userRef, async (snapshot) => {
//       // Prevent concurrent updates
//       if (isUpdatingRef.current) {
//         console.log('⏳ SESSION SYNC: Update already in progress, skipping...');
//         return;
//       }

//       const userData = snapshot.val();
//       if (!userData) {
//         console.log('⚠️ SESSION SYNC: User data not found in Firebase');
//         return;
//       }

//       // Skip first run (initialization)
//       if (!previousDataRef.current) {
//         previousDataRef.current = {
//           userType: session.userType,
//           access: session.access,
//           name: session.name
//         };
//         console.log('📊 SESSION SYNC: Initial data cached, listening for changes...');
//         return;
//       }

//       // Compare with current session data to detect changes
//       const currentData = {
//         userType: session.userType,
//         access: session.access,
//         name: session.name
//       };

//       const newData = {
//         userType: userData.type,
//         access: userData.access,
//         name: userData.name
//       };

//       // Detect actual changes
//       const changes: any = {};
//       let hasChanges = false;
//       let changeDetails: string[] = [];

//       if (newData.userType !== currentData.userType) {
//         changes.userType = newData.userType;
//         changeDetails.push(`Role: ${currentData.userType} → ${newData.userType}`);
//         hasChanges = true;
//       }

//       if (newData.access !== currentData.access) {
//         changes.access = newData.access;
//         changeDetails.push(`Access: ${currentData.access} → ${newData.access}`);
//         hasChanges = true;
//       }

//       if (newData.name !== currentData.name) {
//         changes.name = newData.name;
//         changeDetails.push(`Name: ${currentData.name} → ${newData.name}`);
//         hasChanges = true;
//       }

//       // Only update if there are actual changes
//       if (hasChanges) {
//         isUpdatingRef.current = true;
        
//         console.log('🔄 SESSION SYNC: User data changed in Firebase, updating server session and stores:', {
//           userId: userId.slice(-8),
//           changes: changeDetails,
//           oldData: currentData,
//           newData
//         });

//         try {
//           // 1. Update server session first
//           const sessionSuccess = await updateUserSession(userId, changes);
          
//           if (sessionSuccess) {
//             // 2. Update client stores immediately (without reload)
//             await updateClientStores(userId, changes, currentData);
            
//             // 3. Show user notification
//             if (changeDetails.length > 0) {
//               showUserNotification(
//                 `Account updated: ${changeDetails.join(', ')}`,
//                 'info'
//               );
//             }
            
//             // 4. Update previous data reference
//             previousDataRef.current = newData;
            
//             console.log('✅ SESSION SYNC: All updates completed successfully - no page refresh needed!');
            
//           } else {
//             console.error('❌ SESSION SYNC: Server session update failed');
//             showUserNotification('Failed to sync account changes', 'warning');
//           }
          
//         } catch (error) {
//           console.error('❌ SESSION SYNC: Update process failed:', error);
//           showUserNotification('Error syncing account changes', 'warning');
//         } finally {
//           isUpdatingRef.current = false;
//         }
//       } else {
//         console.log('ℹ️ SESSION SYNC: Firebase data updated but no relevant changes detected');
//       }
//     });

//     return () => {
//       console.log('🔄 SESSION SYNC: Cleaning up Firebase listener for user:', userId);
//       unsubscribe();
//     };
//   }, [session?.userId, isAuthenticated]);

//   return null;
// }
