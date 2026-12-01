// app/home/page.tsx - Updated Dashboard with Server Session
'use client';
import { useState, useEffect, ReactNode, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import { getDatabase, ref, get } from 'firebase/database';
import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { useUserTasks } from '@/app/boards/_hooks/useUserTasks';
import { useRecentAdminPosts } from '@/app/hooks/useRecentAdminPosts';
import { useEvalContext } from '../Evals/_context/EvalContext';
import { useLenisContainer, useHorizontalLenis } from '@/app/hooks/useLenis';
import BarRaceChart from '../Evals/_charts/BarRaceChart';
import { BoardTask } from '@/app/boards/_types/board.types';


import {
  Settings,
  TrendingUp,
  Zap,
  Calendar,
  ArrowRight,
  CheckCircle2,
  Circle,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Activity,
  User,
  Shield,
} from 'lucide-react';

// Add the UserTaskWithBoard interface
interface UserTaskWithBoard extends BoardTask {
  boardName: string;
  boardId: string;
}

/* ---------------------------- UI Components --------------------------- */
function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div 
      className={`bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl ${className}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      {children}
    </motion.div>
  );
}

function CardContent({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-6 ${className}`}>{children}</div>;
}

// Skeleton Components
const TaskCardSkeleton = () => (
  <div className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/20 border border-zinc-700/30">
    <div className="flex-1 min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="h-4 bg-zinc-700/50 rounded animate-pulse flex-1 max-w-48"></div>
        <div className="h-5 w-8 bg-zinc-700/50 rounded-full animate-pulse"></div>
      </div>
      <div className="flex items-center justify-between text-xs">
        <div className="h-3 w-24 bg-zinc-700/50 rounded animate-pulse"></div>
        <div className="h-3 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
      </div>
    </div>
    <div className="w-4 h-4 bg-zinc-700/50 rounded animate-pulse"></div>
  </div>
);

const ForumPostSkeleton = () => (
  <div className="p-3 bg-zinc-800/20 rounded-lg border border-zinc-700/30">
    <div className="flex justify-between items-start mb-2">
      <div className="h-4 bg-zinc-700/50 rounded animate-pulse flex-1 max-w-40"></div>
      <div className="h-5 w-12 bg-zinc-700/50 rounded animate-pulse ml-2"></div>
    </div>
    <div className="h-3 bg-zinc-700/50 rounded animate-pulse mb-2 max-w-52"></div>
    <div className="flex justify-between items-center text-xs">
      <div className="h-3 w-20 bg-zinc-700/50 rounded animate-pulse"></div>
      <div className="h-3 w-16 bg-zinc-700/50 rounded animate-pulse"></div>
    </div>
  </div>
);

const MissionCardSkeleton = () => (
  <div className="text-center p-6 h-full border border-white/10 rounded-xl bg-zinc-800/50">
    <div className="w-12 h-12 bg-zinc-700/50 rounded-lg mx-auto mb-3 animate-pulse"></div>
    <div className="h-5 bg-zinc-700/50 rounded animate-pulse mb-2 max-w-32 mx-auto"></div>
    <div className="space-y-2">
      <div className="h-3 bg-zinc-700/50 rounded animate-pulse"></div>
      <div className="h-3 bg-zinc-700/50 rounded animate-pulse max-w-40 mx-auto"></div>
    </div>
  </div>
);

// Generate distinct colors for evaluations
const generateColors = (count: number): string[] => {
  const colors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
    '#06B6D4', '#F97316', '#84CC16', '#EC4899', '#6366F1',
    '#14B8A6', '#F43F5E', '#8B5A2B', '#0EA5E9', '#A855F7',
    '#22C55E', '#EAB308', '#DC2626', '#7C3AED', '#059669'
  ];
  
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(colors[i % colors.length]);
  }
  return result;
};

export default function Dashboard() {
  // ✅ Use server session instead of Auth context
  const { session, isAuthenticated, loading: sessionLoading } = useServerSession();
  
  // ✅ Early redirect if not authenticated
  if (!sessionLoading && !isAuthenticated) {
    redirect('/');
  }

  // ✅ Show loading state while session is loading
  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-zinc-950/50 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center"
        >
          <div className="w-8 h-8 border-2 border-zinc-600 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-400">Loading dashboard...</p>
        </motion.div>
      </div>
    );
  }

  return <DashboardContent />;
}

function DashboardContent() {
  const { session, isAuthenticated } = useServerSession();
  // Keep the dashboard's hook order stable when session refresh shows loading.
  // ✅ Get user info from session
  const userName = session?.name || session?.email?.split('@')[0] || 'User';
  const userEmail = session?.email || '';
  const userId = session?.userId || '';
  const userType = session?.userType || 'user';

  const [greeting, setGreeting] = useState('Morning');
  const [meetingId, setMeetingId] = useState('');
  
  // Add ref for the main dashboard container
  const dashboardContentRef = useRef<HTMLDivElement>(null);
  
  // Apply Lenis to the dashboard content container using your existing hook
  useLenisContainer(dashboardContentRef.current, {
    duration: 1.2,
    easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    wheelMultiplier: 1,
    touchMultiplier: 2,
  });
  
  // Use EvalContext instead of API fetching
  const { allEvals } = useEvalContext();
  
  // Analytics data
  const [data, setData] = useState<{ [k: string]: any }>({});
  const [averageExecutions, setAverageExecutions] = useState(0);
  const [averageRecordings, setAverageRecordings] = useState(0);

  // Clock tracker - use session userId
  const [clockedIn, setClockedIn] = useState(false);
  const [workDuration, setWorkDuration] = useState(0);
  const [ClockInTime, setClockInTime] = useState('00:00:00');
  const [ClockOutTime, setClockOutTime] = useState('00:00:00');
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [lastClockInTime, setLastClockInTime] = useState<Date | null>(null);
  const [timerInterval, setTimerInterval] = useState<NodeJS.Timeout | null>(null);

  // Filter states
  const [taskFilter, setTaskFilter] = useState<'all' | 'overdue' | 'today' | 'tomorrow' | 'dayAfterTomorrow' | 'later'>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const allowedLocation = {
    latitude: 28.498897,
    longitude: 77.080723
  };

  // Refs for specific scroll containers
  const forumUpdatesRef = useRef<HTMLDivElement>(null);
  const upcomingTasksRef = useRef<HTMLDivElement>(null);
  const filterPillsRef = useRef<HTMLDivElement>(null);
  
  // Use your existing horizontal Lenis hook
  useHorizontalLenis(filterPillsRef.current, {
    duration: 0.6,
    wheelMultiplier: 0.4,
    touchMultiplier: 1.2,
  });

  // Apply Lenis to specific containers using your existing hook
  useLenisContainer(forumUpdatesRef.current);
  useLenisContainer(upcomingTasksRef.current);

  // ✅ Data hooks - now using session data
  const {
    allTasks,
    tasksCount,
    upcomingTasks,
    upcomingTasksCount,
    upcomingTasksByUrgency,
    getTaskUrgencyInfo,
    isLoading: tasksLoading
  } = useUserTasks(50);

  const { 
    posts: recentPosts, 
    loading: postsLoading, 
    error: postsError 
  } = useRecentAdminPosts();

  // ✅ Get user type display info




  // Prevent page shifting and overscroll behavior (minimal changes)
  useEffect(() => {
    const dashboardElement = dashboardContentRef.current;
    if (!dashboardElement) return;

    const preventShift = (e: WheelEvent) => {
      // Only prevent if it's going to cause horizontal scroll
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
      }
      e.stopPropagation();
    };

    const preventHorizontalTouch = (e: TouchEvent) => {
      e.stopPropagation();
    };

    dashboardElement.addEventListener('wheel', preventShift, { passive: false });
    dashboardElement.addEventListener('touchmove', preventHorizontalTouch, { passive: true });

    return () => {
      dashboardElement.removeEventListener('wheel', preventShift);
      dashboardElement.removeEventListener('touchmove', preventHorizontalTouch);
    };
  }, []);

  // Transform EvalContext data to BarRaceChart format
  const barRaceData = useMemo(() => {
    if (!allEvals) return [];

    const evalTypeKey = 'tool-based-eval';
    const category = 'industrial-design';
    
    const evalData = allEvals[evalTypeKey];
    if (!evalData || !evalData[category]) {
      return [];
    }

    const categoryData = evalData[category];
    const evaluations = Object.entries(categoryData);
    const colors = generateColors(evaluations.length);

    const validEvaluations = evaluations
      .map(([evalId, evalData]: [string, any], index) => {
        if (!evalData || typeof evalData !== 'object') {
          return null;
        }

        if (!evalData.recentEvalCycles || !Array.isArray(evalData.recentEvalCycles)) {
          return null;
        }

        const cycles = evalData.recentEvalCycles
          .map((cycle: any) => ({
            cycleId: String(cycle.id),
            success: Number(cycle.success) || 0,
            promptCount: Number(cycle.promptCount) || 0,
            timestamp: ''
          }))
          .filter((cycle: any) => cycle.success > 0 || cycle.promptCount > 0);

        if (cycles.length === 0) {
          return null;
        }

        return {
          evaluationId: evalId,
          evaluationName: evalData.name || evalId.replace(/-/g, ' '),
          cycles,
          color: colors[index]
        };
      })
      .filter((item): item is any => item !== null);

    return validEvaluations;
  }, [allEvals]);

  // Helper function to safely convert Firebase Timestamps to Date
  const convertToDate = (dateValue: any): Date | null => {
    if (!dateValue) return null;

    try {
      // If already a Date object
      if (dateValue instanceof Date) {
        return dateValue;
      }
      
      // If it has a toDate method (Firestore Timestamp)
      if (dateValue && typeof dateValue === 'object' && typeof dateValue.toDate === 'function') {
        return dateValue.toDate();
      }
      
      // If it has seconds property (Firebase Timestamp object)
      if (dateValue && typeof dateValue === 'object' && typeof dateValue.seconds === 'number') {
        return new Date(dateValue.seconds * 1000);
      }
      
      // Try to parse as string or number
      const parsed = new Date(dateValue);
      return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
      return null;
    }
  };

  // Enhanced task categorization - uses allTasks so tasks without due dates appear under "later"
  const categorizedTasks = useMemo(() => {
    if (!allTasks) return { overdue: [], today: [], tomorrow: [], later: [] };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    return allTasks.reduce((acc: { [key: string]: UserTaskWithBoard[] }, task: UserTaskWithBoard) => {
      const jsDate = convertToDate(task.dueDate);

      if (!jsDate || isNaN(jsDate.getTime())) {
        acc.later.push(task);
        return acc;
      }

      const taskDate = new Date(jsDate.getFullYear(), jsDate.getMonth(), jsDate.getDate());

      if (taskDate < today) {
        acc.overdue.push(task);
      } else if (taskDate.getTime() === today.getTime()) {
        acc.today.push(task);
      } else if (taskDate.getTime() === tomorrow.getTime()) {
        acc.tomorrow.push(task);
      } else {
        acc.later.push(task);
      }

      return acc;
    }, { overdue: [], today: [], tomorrow: [], later: [] });
  }, [allTasks]);

  const filteredTasks = useMemo(() => {
    if (!allTasks) return [];

    switch (taskFilter) {
      case 'overdue':
        return categorizedTasks.overdue;
      case 'today':
        return categorizedTasks.today;
      case 'tomorrow':
        return categorizedTasks.tomorrow;
      case 'later':
        return categorizedTasks.later;
      default:
        return allTasks;
    }
  }, [allTasks, categorizedTasks, taskFilter]);

  // Get priority color
  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'high': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'medium': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'low': return 'bg-green-500/20 text-green-400 border-green-500/30';
      default: return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30';
    }
  };

  // Get status color and icon
  const getStatusInfo = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'done':
        return { icon: CheckCircle2, color: 'text-green-400', bgColor: 'bg-green-500/10' };
      case 'in-progress':
      case 'in progress':
        return { icon: Activity, color: 'text-blue-400', bgColor: 'bg-blue-500/10' };
      case 'todo':
      case 'to-do':
        return { icon: Circle, color: 'text-zinc-400', bgColor: 'bg-zinc-500/10' };
      case 'blocked':
        return { icon: AlertCircle, color: 'text-red-400', bgColor: 'bg-red-500/10' };
      default:
        return { icon: Circle, color: 'text-zinc-400', bgColor: 'bg-zinc-500/10' };
    }
  };

  // Format relative time
  const formatRelativeTime = (dateString: string) => {
    if (!dateString) return 'No due date';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return 'Due tomorrow';
    if (diffDays <= 7) return `Due in ${diffDays} days`;
    return `Due ${date.toLocaleDateString()}`;
  };

  // Close filter menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (showFilterMenu && !target.closest('.relative')) {
        setShowFilterMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFilterMenu]);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Morning');
    else if (hour < 18) setGreeting('Afternoon');
    else setGreeting('Evening');
  }, []);

  // ✅ Fetch monthly analytics using session email
  useEffect(() => {
    if (!userEmail || !isAuthenticated) return;

    const fetchMonthlyPerformance = async () => {
      try {
        const db = getFirestore();
        const docRef = doc(db, 'Monthly_Data', 'Monthly_User_Performance');
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const allUsersData = docSnap.data();
          let totalExecutions = 0;
          let totalRecordings = 0;
          let userCount = 0;

          for (let user in allUsersData) {
            totalExecutions += allUsersData[user].total_executions || 0;
            totalRecordings += allUsersData[user].total_recordings || 0;
            userCount++;
          }

          if (userCount > 0) {
            setAverageExecutions(totalExecutions / userCount);
            setAverageRecordings(totalRecordings / userCount);
          }

          if (userEmail && userEmail in allUsersData) {
            setData(allUsersData[userEmail]);
          }
        }
      } catch (error) {
        console.error("Error fetching user performance:", error);
      }
    };

    fetchMonthlyPerformance();
  }, [userEmail, isAuthenticated]);

  // ✅ Clock tracker setup using session userId
  useEffect(() => {
    if (!userId || !isAuthenticated) return;

    const db = getDatabase();
    const today = new Date().toISOString().split("T")[0];
    const sessionsRef = ref(db, `ClockTracker/${userId}/${today}/sessions`);

    get(sessionsRef).then(snapshot => {
      const data = snapshot.val();
      if (data) {
        const sessions = Object.entries(data) as [string, any][];
        const ongoingSession = sessions.find(([_, session]) => session.clockOut === "00:00:00");
        if (ongoingSession) {
          const [sessionId, sessionData] = ongoingSession;
          setClockedIn(true);
          setCurrentSessionId(sessionId);

          const [hours, minutes, seconds] = sessionData.clockIn.split(":").map(Number);
          const clockInDate = new Date();
          clockInDate.setHours(hours, minutes, seconds, 0);
          setLastClockInTime(clockInDate);
          setWorkDuration(Math.floor((new Date().getTime() - clockInDate.getTime()) / 1000));

          const intervalId = setInterval(() => {
            setWorkDuration(Math.floor((new Date().getTime() - clockInDate.getTime()) / 1000));
          }, 1000);
          setTimerInterval(intervalId);
        }
      }
    }).catch(err => {
      console.error("Error fetching clock tracker sessions:", err);
    });

    // Cleanup on unmount
    return () => {
      if (timerInterval) {
        clearInterval(timerInterval);
      }
    };
  }, [userId, isAuthenticated]);

  return (
    <>
      {/* Original Global Styles - KEPT INTACT */}
      <style jsx global>{`
        .glass-panel {
          background: rgba(39, 39, 42, 0.4);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(161, 161, 170, 0.3);
        }

        .hidden-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        .hidden-scrollbar::-webkit-scrollbar {
          display: none;
        }

        .floating-particles::before {
          content: "";
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-image: radial-gradient(
              circle at 20% 80%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            ),
            radial-gradient(
              circle at 80% 20%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            );
          pointer-events: none;
          z-index: -1;
        }

        .line-clamp-1 {
          overflow: hidden;
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 1;
        }

        .line-clamp-2 {
          overflow: hidden;
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
        }
      `}</style>

      {/* Main dashboard container - FIXED FOR BOTTOM CONTENT */}
      <div 
        ref={dashboardContentRef}
        className="min-h-screen bg-zinc-950/50 floating-particles flex flex-col"
        style={{
          height: '100vh',
          overflow: 'auto',
          overscrollBehavior: 'none',
        }}
      >
        <div className="flex-1 container mx-auto">
          <div className="container mx-auto px-6 py-8 pb-24 min-h-[calc(100vh)]">
            
            {/* ✅ Enhanced Header with Session Info */}
            <motion.div 
              className="mb-6 text-center"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="flex items-center justify-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-white">
                  Good {greeting}, {userName}!
                </h1>

              </div>
              {session?.email && (
                <p className="text-sm text-zinc-400">
                  Logged in as {session.email}
                </p>
              )}
            </motion.div>

            {/* Rest of your existing JSX structure remains the same */}
            {/* Mission Statement */}
            <Card className="mb-6">
              <CardContent className="p-4">
                <motion.div 
                  className="text-center mb-6"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                >
                  <h2 className="text-2xl font-bold text-white mb-2">Our Mission</h2>
                  <p className="text-zinc-400 text-lg">Pioneering AI-Driven Engineering Excellence</p>
                </motion.div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      icon: Settings,
                      color: 'orange',
                      title: 'Intelligent Systems Development',
                      description: 'Building foundation models that understand CAD, FEA, and DFM workflows with expert-level precision'
                    },
                    {
                      icon: TrendingUp,
                      color: 'pink',
                      title: 'Generative AI Integration',
                      description: 'Combining mechanical reasoning with AI to understand geometry, physics, and manufacturing feasibility'
                    },
                    {
                      icon: Zap,
                      color: 'yellow',
                      title: 'Autodesk Fusion Focus',
                      description: 'Creating AI co-pilots for integrated design, simulation, and manufacturing environments'
                    }
                  ].map((item, index) => (
                    <motion.div
                      key={index}
                      className="text-center"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.3 + index * 0.1 }}
                    >
                      {!allEvals ? (
                        <MissionCardSkeleton />
                      ) : (
                        <div className="p-6 h-full border border-white/10 rounded-xl bg-zinc-800/50 backdrop-blur-lg hover:bg-zinc-700/50 transition-all duration-300">
                          <div className={`w-12 h-12 bg-${item.color}-500/20 rounded-lg flex items-center justify-center mx-auto mb-3`}>
                            <item.icon className={`w-6 h-6 text-${item.color}-400`} />
                          </div>
                          <h3 className={`text-md font-semibold text-${item.color}-400 mb-2`}>
                            {item.title}
                          </h3>
                          <p className="text-xs text-zinc-400 leading-tight">
                            {item.description}
                          </p>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>

                <motion.div 
                  className="mt-6 text-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.8 }}
                >
                  <p className="text-zinc-500 italic text-sm">
                    "From concept to manufacturable reality — faster, smarter, together."
                  </p>
                </motion.div>
              </CardContent>
            </Card>



 
            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              
              {/* Tool Performance Analytics */}
              <motion.div 
                className="lg:col-span-3 space-y-6"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
              >
                <Card>
                  <CardContent>
                    {/* <div className="mb-6">
                      <h2 className="text-2xl font-bold text-white mb-4">Industrial Design Evals</h2>
                      

                    </div> */}

                    <motion.div 
                      className="bg-zinc-800/30 rounded-lg p-6"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.6, delay: 0.6 }}
                    >
                      <BarRaceChart
                        data={barRaceData}
                        title="Industrial Design Tool Performance"
                        height={500}
                        evalType="tool-based-eval"
                        category="industrial-design"
                      />
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Right Sidebar - Keep your existing sidebar JSX */}
              <motion.div 
                className="lg:col-span-1 space-y-6"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.5 }}
              >
                
                {/* Forum Updates - Redesigned like Tasks Widget */}
                <div className="p-0 bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl">
                  {/* Header with View All button */}
                  <div className="flex justify-between items-center px-4 py-3 border-b border-zinc-700/50 bg-zinc-800/50 rounded-t-xl">
                    <h3 className="text-lg font-semibold text-white">Forum Updates</h3>
                    <Link href="/forums">
                      <motion.button
                        className="text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-zinc-700/50 transition-colors flex items-center gap-1"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        View All
                        <ArrowRight className="w-3 h-3" />
                      </motion.button>
                    </Link>
                  </div>

                  {/* Posts List */}
                  {postsLoading ? (
                    <div className="p-3 space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.4, delay: i * 0.1 }}
                        >
                          <ForumPostSkeleton />
                        </motion.div>
                      ))}
                    </div>
                  ) : postsError ? (
                    <motion.div
                      className="text-center py-8 px-4"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
                      <p className="text-sm text-red-400">Error loading forum updates</p>
                    </motion.div>
                  ) : recentPosts && recentPosts.length > 0 ? (
                    <div
                      ref={forumUpdatesRef}
                      className="max-h-96 overflow-y-auto hidden-scrollbar"
                      style={{ overscrollBehavior: 'contain' }}
                    >
                      <div className="p-3 space-y-2">
                        <AnimatePresence>
                          {recentPosts.slice(0, 10).map((post, index) => (
                            <motion.div
                              key={post.postId}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.3, delay: index * 0.05 }}
                            >
                              <Link
                                href={`/forums/${post.category}/${post.forumName}/${post.postId}`}
                                className="block group"
                              >
                                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-zinc-800/70 transition-colors hover:bg-zinc-700/60">
                                  <div className={`w-1 h-8 rounded-full ${
                                    post.priority === 'High' ? 'bg-red-500/60' :
                                    post.priority === 'Medium' ? 'bg-yellow-500/60' :
                                    'bg-green-500/60'
                                  }`}></div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-white ">{post.title}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className="text-xs text-zinc-400 truncate">{post.forumName}</span>
                                      <span className="text-xs text-zinc-600">•</span>
                                      <span className="text-xs text-zinc-500">{post.date}</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition-colors" />
                                  </div>
                                </div>
                              </Link>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 px-4">
                      <div className="w-12 h-12 bg-zinc-800/50 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Calendar className="w-6 h-6 text-zinc-500" />
                      </div>
                      <p className="text-sm text-zinc-400 mb-1">All caught up!</p>
                      <p className="text-xs text-zinc-600">No recent forum updates.</p>
                    </div>
                  )}
                </div>

                {/* ✅ Enhanced Upcoming Tasks Widget with user info */}
                <div className="p-0 bg-gradient-to-br from-zinc-800/50 to-zinc-900/30 border border-white/10 rounded-xl">
                  {/* Header with View All button */}
                  <div className="flex justify-between items-center px-4 py-3 border-b border-zinc-700/50 bg-zinc-800/50 rounded-t-xl">
                    <h3 className="text-lg font-semibold text-white">Your Tasks</h3>
                    <Link href="/boards">
                      <motion.button 
                        className="text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-zinc-700/50 transition-colors flex items-center gap-1"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        View All
                        <ArrowRight className="w-3 h-3" />
                      </motion.button>
                    </Link>
                  </div>

                  {/* Filter Pills */}
                  <div className="py-3 border-b border-zinc-700/50 relative overflow-hidden">
                    <div 
                      ref={filterPillsRef}
                      className="overflow-x-auto overflow-y-hidden"
                      style={{ 
                        overscrollBehavior: 'contain',
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none'
                      }}
                      onWheel={(e) => {
                        e.stopPropagation();
                        if (filterPillsRef.current) {
                          filterPillsRef.current.scrollLeft += e.deltaY;
                        }
                      }}
                      onTouchMove={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2 w-max px-2">
                        {[
                          { key: 'all', label: 'All', count: tasksCount },
                          { key: 'overdue', label: 'Overdue', count: categorizedTasks.overdue.length },
                          { key: 'today', label: 'Today', count: categorizedTasks.today.length },
                          { key: 'tomorrow', label: 'Tomorrow', count: categorizedTasks.tomorrow.length },
                          { key: 'later', label: 'Later', count: categorizedTasks.later.length }
                        ].map((filter, index) => (
                          <motion.button
                            key={filter.key}
                            onClick={() => setTaskFilter(filter.key as any)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors flex-shrink-0 whitespace-nowrap ${
                              taskFilter === filter.key
                                ? 'bg-zinc-700/50 text-white'
                                : 'bg-zinc-500/50 text-zinc-300 hover:bg-zinc-600/50'
                            }`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.1 }}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            {filter.label} <span className="ml-1.5 opacity-70">{filter.count}</span>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                    
                    {/* Minimal Area but Visible Fade Effects */}
                    <div className="absolute left-0 top-0 bottom-0 w-3 bg-gradient-to-r from-zinc-900/80 via-zinc-900/40 to-transparent pointer-events-none z-10" />
                    <div className="absolute right-0 top-0 bottom-0 w-3 bg-gradient-to-l from-zinc-900/80 via-zinc-900/40 to-transparent pointer-events-none z-10" />
                  </div>

                  {/* Tasks List */}
                  {tasksLoading ? (
                    <div className="p-3 space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => <TaskCardSkeleton key={i} />)}
                    </div>
                  ) : allTasks && allTasks.length > 0 ? (
                    <div>
                      <div 
                        ref={upcomingTasksRef}
                        className="max-h-96 overflow-y-auto hidden-scrollbar"
                        style={{ overscrollBehavior: 'contain' }}
                      >
                        <div className="p-3 space-y-4">
                          <AnimatePresence>
                            {taskFilter === 'all' ? (
                              // Render categorized list for "All" view
                              <>
                                {Object.entries(categorizedTasks).map(([category, tasks]) => (
                                  (tasks as UserTaskWithBoard[]).length > 0 && (
                                    <motion.div 
                                      key={category}
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      transition={{ duration: 0.3 }}
                                    >
                                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1 mb-2">
                                        {category}
                                      </h4>
                                      <div className="space-y-2">
                                        {(tasks as UserTaskWithBoard[]).map((task: UserTaskWithBoard, index: number) => {
                                          const urgencyInfo = getTaskUrgencyInfo(task);
                                          return(
                                            <motion.div
                                              key={task.id}
                                              initial={{ opacity: 0, x: -10 }}
                                              animate={{ opacity: 1, x: 0 }}
                                              transition={{ duration: 0.3, delay: index * 0.05 }}
                                            >
                                              <Link href={`/boards?board_id=${task.boardId}&task_id=${task.id}`} className="block group">
                                                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-zinc-800/70 transition-colors hover:bg-zinc-700/60">
                                                  <div className={`w-1 h-8 rounded-full ${
                                                    urgencyInfo.urgency === 'overdue' ? 'bg-red-500/60' :
                                                    urgencyInfo.urgency === 'high' ? 'bg-orange-500/60' :
                                                    urgencyInfo.urgency === 'medium' ? 'bg-blue-500/60' : 'bg-zinc-600'
                                                  }`}></div>
                                                  <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-white truncate">{task.title}</p>
                                                    <p className="text-xs text-zinc-400 truncate">{task.boardName}</p>
                                                  </div>
                                                  <div className="flex items-center gap-3">
                                                    <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition-colors" />
                                                  </div>
                                                </div>
                                              </Link>
                                            </motion.div>
                                          )
                                        })}
                                      </div>
                                    </motion.div>
                                  )
                                ))}
                              </>
                            ) : (
                              // Render flat list for other filters
                              filteredTasks.map((task: UserTaskWithBoard, index: number) => {
                                const urgencyInfo = getTaskUrgencyInfo(task);
                                return(
                                  <motion.div
                                    key={task.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.3, delay: index * 0.05 }}
                                  >
                                    <Link href={`/boards?board_id=${task.boardId}&task_id=${task.id}`} className="block group">
                                      <div className="flex items-center gap-3 p-2.5 rounded-lg bg-zinc-800/70 transition-colors hover:bg-zinc-700/60">
                                        <div className={`w-1 h-8 rounded-full ${
                                          urgencyInfo.urgency === 'overdue' ? 'bg-red-500' :
                                          urgencyInfo.urgency === 'high' ? 'bg-orange-500' :
                                          urgencyInfo.urgency === 'medium' ? 'bg-blue-500/60' : 'bg-zinc-600'
                                        }`}></div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-white truncate">{task.title}</p>
                                          <p className="text-xs text-zinc-400 truncate">{task.boardName}</p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                          <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-white transition-colors" />
                                        </div>
                                      </div>
                                    </Link>
                                  </motion.div>
                                )
                              })
                            )}
                          </AnimatePresence>
                          
                          {filteredTasks.length === 0 && taskFilter !== 'all' && (
                            <motion.div className="text-center py-4">
                              <p className="text-sm text-zinc-500">No tasks in this category.</p>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 px-4">
                      <div className="w-12 h-12 bg-zinc-800/50 rounded-full flex items-center justify-center mx-auto mb-3">
                        <CheckCircle2 className="w-6 h-6 text-green-500" />
                      </div>
                      <p className="text-sm text-zinc-400 mb-1">All clear!</p>
                      <p className="text-xs text-zinc-600">No upcoming tasks for now.</p>
                    </div>
                  )}
                </div>

              </motion.div>
            </div>


          </div>
        </div>
      </div>
    </>
  );
}
