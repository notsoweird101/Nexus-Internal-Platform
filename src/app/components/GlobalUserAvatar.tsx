// components/GlobalUserAvatar.tsx - Updated with Permission Matrix Types
'use client';

import React, { useState, useMemo } from 'react';
import { useUser } from '../hooks/useGlobalUserData';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import { TEAM_LEAD_TYPES, ADMIN_TYPES } from '@/app/config/permissions-matrix'; // ✅ ADDED: Import permission matrix types

interface GlobalUserAvatarProps {
  userId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showTooltip?: boolean;
  showOnlineStatus?: boolean;
  showLastSeen?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}

const sizeMap = {
  xs: 'w-4 h-4 text-xs',
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-sm',
  lg: 'w-12 h-12 text-lg',
  xl: 'w-16 h-16 text-xl',
};

const onlineIndicatorSizeMap = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
  lg: 'w-4 h-4',
  xl: 'w-5 h-5',
};

const indicatorPositionMap = {
  xs: 'bottom-0 right-0',
  sm: 'bottom-0 right-0', 
  md: 'bottom-0 right-0',
  lg: 'bottom-1 right-1',
  xl: 'bottom-1 right-1',
};

// ✅ 3-state presence handling
type PresenceState = 'online' | 'away' | 'offline';

const getPresenceState = (presence: any, isOnline: boolean): PresenceState => {
  if (!presence || !isOnline) return 'offline';
  
  const now = Date.now();
  const lastActivity = presence.lastActivity || presence.timestamp;
  const idleTime = now - lastActivity;
  const fiveMinutes = 5 * 60 * 1000;
  
  if (presence.state === 'online' && idleTime < fiveMinutes) {
    return 'online';
  } else if (presence.state === 'online' && idleTime >= fiveMinutes) {
    return 'away';
  }
  
  return 'offline';
};

const presenceStateMap = {
  online: {
    color: 'bg-green-500',
    label: 'Online',
    description: 'Active now'
  },
  away: {
    color: 'bg-yellow-500',
    label: 'Away',
    description: 'Idle for a while'
  },
  offline: {
    color: 'bg-gray-400',
    label: 'Offline',
    description: 'Not available'
  }
};

export function GlobalUserAvatar({
  userId,
  size = 'md',
  className = '',
  showTooltip = true,
  showOnlineStatus = false,
  showLastSeen = false,
  interactive = false,
  onClick
}: GlobalUserAvatarProps) {
  const { user, loading, isOnline, lastSeen, presence } = useUser(userId);
  const { session, isAuthenticated } = useServerSession();
  const [imgError, setImgError] = useState(false);
  const [hover, setHover] = useState(false);

  // ✅ UPDATED: Permission-based tooltip logic using permission matrix
  const shouldShowTooltip = useMemo(() => {
    if (!showTooltip || !isAuthenticated || !session) return false;
    
    const currentUserType = session.userType;
    
    // ✅ UPDATED: Use imported permission matrix types
    const privilegedTypes = [...ADMIN_TYPES, ...TEAM_LEAD_TYPES];
    
    // Define user types that shouldn't see detailed tooltips
    const restrictedTypes = ['Domain Expert', 'In-House Team', 'Agent Trainer'];
    
    // Don't show tooltips for restricted user types
    if (currentUserType && restrictedTypes.includes(currentUserType)) {
      return false;
    }
    
    // ✅ UPDATED: Show tooltips for admin and team lead roles from permission matrix
    return privilegedTypes.includes(currentUserType as any);
  }, [showTooltip, isAuthenticated, session?.userType]);

  // ✅ UPDATED: Get user role information based on permission matrix
  const getCurrentUserRole = () => {
    if (!session) return { 
      isAdmin: false, 
      isTeamLead: false, 
      canViewDetails: false,
      userType: null
    };
    
    const userType = session.userType;
    
    return {
      isAdmin: ADMIN_TYPES.includes(userType as any),
      isTeamLead: TEAM_LEAD_TYPES.includes(userType as any),
      canViewDetails: [...ADMIN_TYPES, ...TEAM_LEAD_TYPES].includes(userType as any),
      userType: userType
    };
  };

  const currentUserRole = getCurrentUserRole();

  // Calculate 3-state presence
  const presenceState: PresenceState = getPresenceState(presence, isOnline);
  const presenceConfig = presenceStateMap[presenceState];

  if (loading) {
    return (
      <div
        className={`${sizeMap[size]} ${className} rounded-full bg-zinc-600 animate-pulse flex items-center justify-center relative`}
      >
        <div className="w-2 h-2 bg-zinc-400 rounded-full animate-pulse"></div>
        {showOnlineStatus && (
          <div
            className={`absolute ${indicatorPositionMap[size]} ${onlineIndicatorSizeMap[size]} rounded-full bg-zinc-500 animate-pulse border-2 border-white`}
          />
        )}
      </div>
    );
  }

  const initials = user?.name
    ? user.name
        .split(' ')
        .slice(0, 2)
        .map(w => w[0])
        .join('')
        .toUpperCase()
    : '?';

  const palette = [
    'bg-red-500',
    'bg-blue-500', 
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-teal-500',
  ];
  const avatarColor =
    palette[
      [...userId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
        palette.length
    ];

  const formatLastSeen = (lastSeenDate: Date | null): string => {
    if (!lastSeenDate) return 'Never';
    
    const now = new Date();
    const diffMs = now.getTime() - lastSeenDate.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return lastSeenDate.toLocaleDateString();
  };

  if (!user) {
    return (
      <div
        className={`${sizeMap[size]} ${className} rounded-full bg-zinc-600 flex items-center justify-center text-zinc-400 relative`}
      >
        ?
        {showOnlineStatus && (
          <div
            className={`absolute ${indicatorPositionMap[size]} ${onlineIndicatorSizeMap[size]} rounded-full bg-gray-400 border-2 border-white`}
            title="Offline"
          />
        )}
      </div>
    );
  }

  const avatarElement = (
    <div
      className={`relative ${interactive ? 'cursor-pointer' : ''}`}
      onMouseEnter={() => shouldShowTooltip && setHover(true)}
      onMouseLeave={() => shouldShowTooltip && setHover(false)}
      onClick={onClick}
    >
      <div
        className={`${sizeMap[size]} ${className} rounded-full overflow-hidden flex items-center justify-center ${
          interactive ? 'hover:ring-2 hover:ring-zinc-500 transition-all' : ''
        }`}
      >
        {user.profileImage && !imgError ? (
          <img
            src={user.profileImage}
            alt={user.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span
            className={`w-full h-full flex items-center justify-center font-medium text-white ${avatarColor}`}
          >
            {initials}
          </span>
        )}
      </div>

      {/* Bottom-right positioned 3-state presence indicator */}
      {showOnlineStatus && (
        <div
          className={`absolute ${indicatorPositionMap[size]} ${onlineIndicatorSizeMap[size]} rounded-full border-2 border-white transition-colors duration-300 z-10 ${presenceConfig.color}`}
          title={`${presenceConfig.label} - ${presenceConfig.description}`}
        />
      )}

      {/* ✅ UPDATED: Conditional tooltip rendering based on permission matrix */}
      {shouldShowTooltip && hover && user && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50">
          <div className="bg-zinc-800 text-zinc-100 px-3 py-2 rounded-lg shadow-lg border border-zinc-700 whitespace-nowrap max-w-xs">
            <div className="font-medium text-center">{user.name}</div>
            
            {/* ✅ UPDATED: Only show email for privileged users (admin/team leads) */}
            {user.email && currentUserRole.canViewDetails && (
              <div className="text-xs text-zinc-400 text-center">{user.email}</div>
            )}
            
            <div className="text-xs text-zinc-400 text-center mt-1">
              {user.type} {user.project && currentUserRole.canViewDetails && `• ${user.project}`}
            </div>
            
            {(showOnlineStatus || showLastSeen) && (
              <div className="text-xs text-zinc-400 text-center mt-1 border-t border-zinc-600 pt-1">
                {showOnlineStatus && (
                  <div className="flex items-center justify-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${presenceConfig.color}`} />
                    <span className={presenceState === 'away' ? 'text-yellow-300' : presenceState === 'online' ? 'text-green-300' : ''}>
                      {presenceConfig.label}
                    </span>
                  </div>
                )}
                
                {/* ✅ UPDATED: Only show detailed activity for admin/team leads */}
                {presenceState === 'away' && presence?.lastActivity && currentUserRole.canViewDetails && (
                  <div className="text-center text-yellow-300">
                    Idle for {Math.floor((Date.now() - presence.lastActivity) / (1000 * 60))}m
                  </div>
                )}
                
                {showLastSeen && presenceState === 'offline' && currentUserRole.canViewDetails && (
                  <div className="text-center">
                    Last seen: {formatLastSeen(lastSeen)}
                  </div>
                )}
                
                {presence?.browser && currentUserRole.canViewDetails && (
                  <div className="text-center">
                    via {presence.browser}
                  </div>
                )}
              </div>
            )}
            
            {user.status && user.status !== 'Joined' && (
              <div className="text-xs text-yellow-400 text-center mt-1">
                Status: {user.status}
              </div>
            )}

            {/* ✅ UPDATED: Show current user's permission level using permission matrix */}
            {currentUserRole.isAdmin && (
              <div className="text-xs text-blue-400 text-center mt-1 border-t border-zinc-600 pt-1">
                Viewing as: {currentUserRole.userType}
                {ADMIN_TYPES.includes(currentUserRole.userType as any) && ' (Admin)'}
                {TEAM_LEAD_TYPES.includes(currentUserRole.userType as any) && ' (Team Lead)'}
              </div>
            )}
          </div>
          
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-zinc-800"></div>
        </div>
      )}
    </div>
  );

  return avatarElement;
}

// ✅ UPDATED: AvatarGroup component with permission matrix-based permissions
export function AvatarGroup({ 
  userIds, 
  maxVisible = 3, 
  size = 'md',
  showOnlineStatus = false,
  className = ''
}: {
  userIds: string[];
  maxVisible?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnlineStatus?: boolean;
  className?: string;
}) {
  const { session, isAuthenticated } = useServerSession();
  const visibleUsers = userIds.slice(0, maxVisible);
  const remainingCount = Math.max(0, userIds.length - maxVisible);

  // ✅ UPDATED: Permission-based tooltip control using permission matrix
  const shouldShowTooltips = useMemo(() => {
    if (!isAuthenticated || !session) return false;
    
    const currentUserType = session.userType;
    
    // ✅ UPDATED: Use imported permission matrix types
    const privilegedTypes = [...ADMIN_TYPES, ...TEAM_LEAD_TYPES];
    
    // Define user types that shouldn't see detailed tooltips
    const restrictedTypes = ['Domain Expert', 'In-House Team', 'Agent Trainer'];
    
    // Don't show tooltips for restricted user types
    if (currentUserType && restrictedTypes.includes(currentUserType)) {
      return false;
    }
    
    // Show tooltips for privileged user types from permission matrix
    return privilegedTypes.includes(currentUserType as any);
  }, [isAuthenticated, session?.userType]);

  return (
    <div className={`flex -space-x-1 ${className}`}>
      {visibleUsers.map((userId, index) => (
        <GlobalUserAvatar
          key={userId}
          userId={userId}
          size={size}
          showOnlineStatus={showOnlineStatus}
          className="ring-2 ring-zinc-800 relative"
          showTooltip={shouldShowTooltips}
        />
      ))}
      
      {remainingCount > 0 && (
        <div
          className={`${sizeMap[size]} bg-zinc-700 rounded-full flex items-center justify-center text-xs text-zinc-300 font-medium ring-2 ring-zinc-800 relative`}
          title={shouldShowTooltips ? `${remainingCount} more users` : undefined}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
}
