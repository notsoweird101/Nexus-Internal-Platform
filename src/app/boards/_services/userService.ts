// // /boards/_services/userService.ts
// import { getCache, setCache } from '../../utils/cacheManager'; // Adjust path as needed
// import { doc, getDoc } from 'firebase/firestore';
// import { db } from '../../utils/init-firebase';
// import useFirebaseData from '../../hooks/useFirebaseData';

// interface UserData {
//   email: string;
//   name: string;
//   type: string;
//   project: string;
// }

// // Hook to get user data with caching
// export function useUserData(userId: string) {
//   const { data: invitedUsers } = useFirebaseData('invitedUsers');
  
//   const getUserData = async (userId: string): Promise<UserData | null> => {
//     if (!userId) return null;
    
//     // Try cache first
//     const cacheKey = `user-${userId}`;
//     const cached = await getCache(cacheKey);
//     if (cached) return cached;
    
//     // Try IndexedDB (invitedUsers)
//     if (invitedUsers && invitedUsers[userId]) {
//       const userData = {
//         email: invitedUsers[userId].email,
//         name: invitedUsers[userId].name,
//         type: invitedUsers[userId].type,
//         project: invitedUsers[userId].project
//       };
      
//       // Cache the result
//       await setCache(cacheKey, userData);
//       return userData;
//     }
    
//     // Fallback to Firestore
//     try {
//       const userDoc = await getDoc(doc(db, 'invitedUsers', userId));
//       if (userDoc.exists()) {
//         const userData = userDoc.data() as UserData;
//         await setCache(cacheKey, userData);
//         return userData;
//       }
//     } catch (error) {
//       console.error('Error fetching user from Firestore:', error);
//     }
    
//     return null;
//   };
  
//   return { getUserData };
// }
