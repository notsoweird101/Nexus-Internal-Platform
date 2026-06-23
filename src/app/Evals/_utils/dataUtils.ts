import { BaseEval, EvalCycle } from '../_data';

export function calculateTrend(current: number, previous: number | undefined): 'up' | 'down' | 'stable' {
  if (!previous) return 'stable';
  if (current > previous) return 'up';
  if (current < previous) return 'down';
  return 'stable';
}

export function calculateTrendValue(current: number, previous: number | undefined): string {
  if (!previous) return '';
  const diff = current - previous;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}`;
}

export function formatDate(timestamp: string, format: 'short' | 'long' = 'short'): string {
  const date = new Date(timestamp);
  
  if (format === 'long') {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }
  
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });
}

export function calculateSuccessRate(evaluation: BaseEval): number {
  const latestCycle = evaluation.recentEvalCycles[0];
  return latestCycle?.success || 0;
}

export function calculateAverageSuccessRate(evals: BaseEval[]): number {
  if (evals.length === 0) return 0;
  
  const total = evals.reduce((sum, evaluation) => sum + calculateSuccessRate(evaluation), 0);
  return total / evals.length;
}

export function getTotalPrompts(evaluation: BaseEval): number {
  const latestCycle = evaluation.recentEvalCycles[0];
  return latestCycle?.promptCount || 0;
}

export function sortEvalsByPerformance(evals: BaseEval[], order: 'asc' | 'desc' = 'desc'): BaseEval[] {
  return [...evals].sort((a, b) => {
    const aRate = calculateSuccessRate(a);
    const bRate = calculateSuccessRate(b);
    return order === 'desc' ? bRate - aRate : aRate - bRate;
  });
}

export function filterEvalsBySuccessRate(
  evals: BaseEval[], 
  minRate: number, 
  maxRate: number = 100
): BaseEval[] {
  return evals.filter(evaluation => {
    const rate = calculateSuccessRate(evaluation);
    return rate >= minRate && rate <= maxRate;
  });
}

export function groupEvalsByCategory<T extends BaseEval>(
  evals: Record<string, T[]>
): Array<{ category: string; evals: T[]; avgSuccessRate: number }> {
  return Object.entries(evals).map(([category, categoryEvals]) => ({
    category,
    evals: categoryEvals,
    avgSuccessRate: calculateAverageSuccessRate(categoryEvals)
  }));
}