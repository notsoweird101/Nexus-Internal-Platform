

// /app/src/_global/hooks/useAuth.ts
import { useAuth as useExistingAuth } from '../context/AuthContext';


interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: { id: string; email: string; type: string } | null;
}


export function useAuth(): AuthState {
  const { loading, userType, userData } = useExistingAuth();


  // Convert your existing auth to the format RBAC expects
  const isAuthenticated = !!userType && !!userData;
  
  const user = isAuthenticated ? {
    id: userData.id || '',
    email: userData.email || '',
    type: userData.type || userType
  } : null;


  return {
    isAuthenticated,
    isLoading: loading,
    user
  };
}


// Helper function for RBAC system
export function getCurrentUserId(): string | null {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('userID') || localStorage.getItem('userAutoID') || null;
  }
  return null;
}