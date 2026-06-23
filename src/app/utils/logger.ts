// /app/src/_global/utils/logger.ts
const isDevelopment = process.env.NODE_ENV === 'development';

export const logger = {
  log: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.log(message, ...args);
    }
  },
  warn: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.warn(message, ...args);
    }
  },
  error: (message: string, ...args: any[]) => {
    console.error(message, ...args); // Always log errors
  },
  debug: (message: string, ...args: any[]) => {
    if (isDevelopment) {
      console.log(`🔍 DEBUG: ${message}`, ...args);
    }
  }
};
