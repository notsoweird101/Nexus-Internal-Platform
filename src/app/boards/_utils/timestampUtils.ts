// /boards/_utils/timestampUtils.ts
import { Timestamp } from 'firebase/firestore';

/**
 * Type definition for date-like values that might come from Firestore
 */
export type DateLike = Date | Timestamp | string | number | null | undefined | { seconds: number; nanoseconds: number };

/**
 * Safely convert any date-like value to a JavaScript Date object
 * This single function handles all possible date types from Firestore
 */
export function toDate(value: DateLike): Date;
export function toDate(value: Date | Timestamp): Date;
export function toDate(value: string | number): Date;
export function toDate(value: any): Date {
  // Handle null/undefined
  if (!value) {
    return new Date(0);
  }
  
  // Already a Date object
  if (value instanceof Date) {
    return value;
  }
  
  // Firestore Timestamp (has toDate method)
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  
  // Handle Timestamp-like objects (serialized from Firestore)
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof value.seconds === 'number') {
    try {
      return new Timestamp(value.seconds, value.nanoseconds || 0).toDate();
    } catch (error) {

      return new Date(0);
    }
  }
  
  // String or number that can be parsed
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return isNaN(date.getTime()) ? new Date(0) : date;
  }
  
  // Fallback for unknown types

  return new Date(0);
}

/**
 * Get numeric timestamp for comparison purposes
 */
export const getTimestamp = (value: DateLike): number => {
  return toDate(value).getTime();
};

/**
 * Convert any date-like value to a format suitable for Firestore storage
 */
export const prepareForFirestore = (value: DateLike): Date | undefined => {
  if (!value) {
    return undefined;
  }
  
  const converted = toDate(value);
  
  // Don't store epoch dates (likely indicates invalid input)
  if (converted.getTime() === 0) {
    return undefined;
  }
  
  return converted;
};

/**
 * Convert any date-like value to an ISO string for display/serialization
 */
export const toISOString = (value: DateLike): string => {
  return toDate(value).toISOString();
};

/**
 * Check if a date-like value represents a valid date
 */
export const isValidDate = (value: DateLike): boolean => {
  if (!value) return false;
  
  const date = toDate(value);
  return !isNaN(date.getTime()) && date.getTime() > 0;
};

/**
 * Format a date-like value for human-readable display
 */
export const formatDate = (
  value: DateLike, 
  options: Intl.DateTimeFormatOptions = { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  }
): string => {
  const date = toDate(value);
  
  if (!isValidDate(value)) {
    return 'Invalid Date';
  }
  
  try {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  } catch (error) {
    return date.toLocaleDateString();
  }
};

/**
 * Get relative time string (e.g., "2 hours ago", "in 3 days")
 */
export const getRelativeTime = (value: DateLike, baseDate?: Date): string => {
  const date = toDate(value);
  const base = baseDate || new Date();
  
  if (!isValidDate(value)) {
    return 'Invalid Date';
  }
  
  const diffMs = base.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  const diffWeek = Math.floor(diffDay / 7);
  const diffMonth = Math.floor(diffDay / 30);
  const diffYear = Math.floor(diffDay / 365);
  
  if (Math.abs(diffSec) < 60) return 'just now';
  if (Math.abs(diffMin) < 60) return `${Math.abs(diffMin)} minute${Math.abs(diffMin) !== 1 ? 's' : ''} ${diffMin > 0 ? 'ago' : 'from now'}`;
  if (Math.abs(diffHour) < 24) return `${Math.abs(diffHour)} hour${Math.abs(diffHour) !== 1 ? 's' : ''} ${diffHour > 0 ? 'ago' : 'from now'}`;
  if (Math.abs(diffDay) < 7) return `${Math.abs(diffDay)} day${Math.abs(diffDay) !== 1 ? 's' : ''} ${diffDay > 0 ? 'ago' : 'from now'}`;
  if (Math.abs(diffWeek) < 4) return `${Math.abs(diffWeek)} week${Math.abs(diffWeek) !== 1 ? 's' : ''} ${diffWeek > 0 ? 'ago' : 'from now'}`;
  if (Math.abs(diffMonth) < 12) return `${Math.abs(diffMonth)} month${Math.abs(diffMonth) !== 1 ? 's' : ''} ${diffMonth > 0 ? 'ago' : 'from now'}`;
  return `${Math.abs(diffYear)} year${Math.abs(diffYear) !== 1 ? 's' : ''} ${diffYear > 0 ? 'ago' : 'from now'}`;
};

/**
 * Check if a date is overdue (past current time)
 */
export const isOverdue = (value: DateLike, baseDate?: Date): boolean => {
  if (!isValidDate(value)) return false;
  
  const date = toDate(value);
  const base = baseDate || new Date();
  
  return date.getTime() < base.getTime();
};

/**
 * Check if two date-like values represent the same day
 */
export const isSameDay = (date1: DateLike, date2: DateLike): boolean => {
  if (!isValidDate(date1) || !isValidDate(date2)) return false;
  
  const d1 = toDate(date1);
  const d2 = toDate(date2);
  
  return d1.getFullYear() === d2.getFullYear() &&
         d1.getMonth() === d2.getMonth() &&
         d1.getDate() === d2.getDate();
};

/**
 * Sort helper function for arrays containing objects with date properties
 */
export const createDateSorter = <T>(
  dateKey: keyof T, 
  order: 'asc' | 'desc' = 'desc'
) => {
  return (a: T, b: T): number => {
    const timestampA = getTimestamp(a[dateKey] as DateLike);
    const timestampB = getTimestamp(b[dateKey] as DateLike);
    
    return order === 'desc' 
      ? timestampB - timestampA  // Newest first
      : timestampA - timestampB; // Oldest first
  };
};

/**
 * Batch convert an array of objects with date properties
 */
export const convertDatesInArray = <T extends Record<string, any>>(
  items: T[], 
  dateKeys: (keyof T)[]
): T[] => {
  return items.map(item => {
    const converted = { ...item };
    
    dateKeys.forEach(key => {
      if (converted[key]) {
        converted[key] = toDate(converted[key] as DateLike) as T[keyof T];
      }
    });
    
    return converted;
  });
};

/**
 * Create a date range filter function
 */
export const createDateRangeFilter = <T>(
  dateKey: keyof T,
  startDate: DateLike,
  endDate: DateLike
) => {
  const startTimestamp = getTimestamp(startDate);
  const endTimestamp = getTimestamp(endDate);
  
  return (item: T): boolean => {
    const itemTimestamp = getTimestamp(item[dateKey] as DateLike);
    return itemTimestamp >= startTimestamp && itemTimestamp <= endTimestamp;
  };
};

// Export common date constants
export const DATE_CONSTANTS = {
  MINUTE_MS: 60 * 1000,
  HOUR_MS: 60 * 60 * 1000,
  DAY_MS: 24 * 60 * 60 * 1000,
  WEEK_MS: 7 * 24 * 60 * 60 * 1000,
  MONTH_MS: 30 * 24 * 60 * 60 * 1000,
  YEAR_MS: 365 * 24 * 60 * 60 * 1000
} as const;

/**
 * Default export object with all utilities
 */
const timestampUtils = {
  toDate,
  getTimestamp,
  prepareForFirestore,
  toISOString,
  isValidDate,
  formatDate,
  getRelativeTime,
  isOverdue,
  isSameDay,
  createDateSorter,
  convertDatesInArray,
  createDateRangeFilter,
  DATE_CONSTANTS
};

export default timestampUtils;
