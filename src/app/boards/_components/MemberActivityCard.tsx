// /boards/[id]/_components/MemberActivityCard.tsx
/**
 * PURPOSE: Display team member activity and performance
 * FEATURES: Task completion rates, activity indicators, and member rankings
 */

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Users, User, Award, Activity } from 'lucide-react';

interface MemberActivity {
  userId: string;
  tasksAssigned: number;
  tasksCompleted: number;
  completionRate: number;
}

interface MemberActivityCardProps {
  members: MemberActivity[];
  title: string;
}

export function MemberActivityCard({ members, title }: MemberActivityCardProps) {
  const sortedMembers = members.sort((a, b) => b.completionRate - a.completionRate);
  
  const getActivityLevel = (rate: number) => {
    if (rate >= 80) return { level: 'High', color: 'text-green-400', bg: 'bg-green-500/10' };
    if (rate >= 60) return { level: 'Medium', color: 'text-yellow-400', bg: 'bg-yellow-500/10' };
    if (rate >= 40) return { level: 'Low', color: 'text-orange-400', bg: 'bg-orange-500/10' };
    return { level: 'Inactive', color: 'text-red-400', bg: 'bg-red-500/10' };
  };

  const getMemberInitials = (userId: string) => {
    return userId.substring(0, 2).toUpperCase();
  };

  return (
    <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6">
      <div className="flex items-center gap-2 mb-6">
        <Users className="w-5 h-5 text-orange-400" />
        <h3 className="text-lg font-semibold text-zinc-100">{title}</h3>
      </div>
      
      {sortedMembers.length === 0 ? (
        <div className="text-center py-8 text-zinc-500">
          <User className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No member activity data</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedMembers.slice(0, 5).map((member, index) => {
            const activity = getActivityLevel(member.completionRate);
            
            return (
              <motion.div
                key={member.userId}
                className="flex items-center justify-between p-3 bg-zinc-700/30 rounded-lg hover:bg-zinc-700/50 transition-colors"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1, duration: 0.3 }}
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className="relative">
                    <div className="w-10 h-10 bg-zinc-600 rounded-full flex items-center justify-center text-sm font-medium text-zinc-100">
                      {getMemberInitials(member.userId)}
                    </div>
                    {index === 0 && member.completionRate > 0 && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-500 rounded-full flex items-center justify-center">
                        <Award className="w-2.5 h-2.5 text-yellow-900" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-zinc-100">{member.userId}</h4>
                      {index === 0 && member.completionRate > 0 && (
                        <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full">
                          Top Performer
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-zinc-400 mt-1">
                      <span>{member.tasksAssigned} assigned</span>
                      <span>{member.tasksCompleted} completed</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className={`px-2 py-1 rounded-full ${activity.bg}`}>
                    <span className={`text-xs font-medium ${activity.color}`}>
                      {activity.level}
                    </span>
                  </div>
                  <span className={`font-medium ${activity.color}`}>
                    {member.completionRate.toFixed(1)}%
                  </span>
                </div>
              </motion.div>
            );
          })}
          
          {sortedMembers.length > 5 && (
            <div className="text-center pt-2">
              <span className="text-zinc-500 text-sm">
                +{sortedMembers.length - 5} more members
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
