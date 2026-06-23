'use client';

import { useState, useEffect } from 'react';
import { TeamTaskService } from '../_services/team-task-service';
import { TeamTask } from '../_types/team.types';

export function useTeamTasks(teamId: string | null) {
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!teamId) { setTasks([]); return; }
    setLoading(true);
    return TeamTaskService.subscribeToTeamTasks(teamId, (t) => {
      setTasks(t);
      setLoading(false);
    });
  }, [teamId]);

  return { tasks, loading };
}

export function useAllTeamTasks() {
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => TeamTaskService.subscribeToAllTeamTasks(t => {
    setTasks(t);
    setLoading(false);
  }), []);
  return { tasks, loading };
}
