
export interface CycleData {
    cycleId: string;
    success: number;
    failure: number;
    promptCount: number;
    timestamp?: any;
  }
  
  export interface ComparisonMetrics {
    avgSuccess: number;
    avgFailure: number;
    totalPrompts: number;
    cycleCount: number;
    trend: 'up' | 'down' | 'stable';
    variance: number;
    bestCycle: CycleData | null;
    worstCycle: CycleData | null;
  }
  
  // Calculate comprehensive metrics for comparison
  export function calculateComparisonMetrics(cycles: CycleData[]): ComparisonMetrics {
    if (cycles.length === 0) {
      return {
        avgSuccess: 0,
        avgFailure: 0,
        totalPrompts: 0,
        cycleCount: 0,
        trend: 'stable',
        variance: 0,
        bestCycle: null,
        worstCycle: null
      };
    }
  
    // Sort cycles by ID for trend calculation
    const sortedCycles = [...cycles].sort((a, b) => {
      const aNum = parseInt(a.cycleId) || 0;
      const bNum = parseInt(b.cycleId) || 0;
      return aNum - bNum;
    });
  
    // Basic calculations
    const avgSuccess = cycles.reduce((sum, cycle) => sum + cycle.success, 0) / cycles.length;
    const avgFailure = cycles.reduce((sum, cycle) => sum + cycle.failure, 0) / cycles.length;
    const totalPrompts = cycles.reduce((sum, cycle) => sum + cycle.promptCount, 0);
  
    // Variance calculation
    const variance = cycles.reduce((sum, cycle) => {
      return sum + Math.pow(cycle.success - avgSuccess, 2);
    }, 0) / cycles.length;
  
    // Find best and worst cycles
    const bestCycle = cycles.reduce((best, cycle) => 
      cycle.success > best.success ? cycle : best, cycles[0]);
    const worstCycle = cycles.reduce((worst, cycle) => 
      cycle.success < worst.success ? cycle : worst, cycles[0]);
  
    // Trend calculation (comparing first half vs second half)
    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (sortedCycles.length >= 2) {
      const midpoint = Math.floor(sortedCycles.length / 2);
      const firstHalf = sortedCycles.slice(0, midpoint);
      const secondHalf = sortedCycles.slice(midpoint);
      
      const firstHalfAvg = firstHalf.reduce((sum, c) => sum + c.success, 0) / firstHalf.length;
      const secondHalfAvg = secondHalf.reduce((sum, c) => sum + c.success, 0) / secondHalf.length;
      
      const difference = secondHalfAvg - firstHalfAvg;
      if (Math.abs(difference) > 2) { // 2% threshold for trend detection
        trend = difference > 0 ? 'up' : 'down';
      }
    }
  
    return {
      avgSuccess,
      avgFailure,
      totalPrompts,
      cycleCount: cycles.length,
      trend,
      variance,
      bestCycle,
      worstCycle
    };
  }
  
  // Generate comparison insights
  export function generateComparisonInsights(data: any[]): string[] {
    const insights: string[] = [];
  
    if (data.length === 0) return insights;
  
    // Find top performer
    const topPerformer = data.reduce((best, item) => 
      item.metadata.avgSuccess > best.metadata.avgSuccess ? item : best, data[0]);
    insights.push(`${topPerformer.metadata.name} has the highest success rate at ${topPerformer.metadata.avgSuccess.toFixed(1)}%`);
  
    // Find most improved
    const mostImproved = data.filter(item => item.metadata.trend === 'up');
    if (mostImproved.length > 0) {
      insights.push(`${mostImproved.length} evaluation${mostImproved.length > 1 ? 's show' : ' shows'} improving trends`);
    }
  
    // Find most consistent (lowest variance)
    if (data.length > 1) {
      const avgVariance = data.reduce((sum, item) => {
        const cycles = item.cycles;
        const avg = cycles.reduce((s: number, c: any) => s + c.success, 0) / cycles.length;
        const variance = cycles.reduce((s: number, c: any) => s + Math.pow(c.success - avg, 2), 0) / cycles.length;
        return sum + variance;
      }, 0) / data.length;
      
      insights.push(`Average performance variance across comparisons: ${avgVariance.toFixed(1)}%`);
    }
  
    // Cycle coverage insight
    const totalUniqueCycles = new Set(data.flatMap(item => item.cycles.map((c: any) => c.cycleId))).size;
    insights.push(`Comparison spans ${totalUniqueCycles} unique evaluation cycles`);
  
    return insights;
  }
  
  // Export data to different formats
  export function exportComparisonData(data: any[], format: 'csv' | 'json' = 'csv'): string {
    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    }
  
    // CSV format
    const headers = ['Name', 'Type', 'Category', 'Avg Success', 'Avg Failure', 'Total Prompts', 'Cycles', 'Trend'];
    const rows = data.map(item => [
      item.metadata.name,
      item.evalType,
      item.category || 'N/A',
      item.metadata.avgSuccess.toFixed(2),
      item.cycles.reduce((sum: number, c: any) => sum + c.failure, 0) / item.cycles.length,
      item.cycles.reduce((sum: number, c: any) => sum + c.promptCount, 0),
      item.metadata.totalCycles,
      item.metadata.trend
    ]);
  
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }