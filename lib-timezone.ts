/**
 * Singapore Timezone Utilities
 * All date/time operations in the app use Singapore timezone (Asia/Singapore)
 * Never use new Date() - always use these utilities
 */

/**
 * Get current date/time in Singapore timezone
 * Returns ISO 8601 string
 */
export function getSingaporeNow(): string {
  const now = new Date();
  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  };
  
  const formatter = new Intl.DateTimeFormat('en-CA', options);
  const parts = formatter.formatToParts(now);
  const dateObj: Record<string, string> = {
    year: '',
    month: '',
    day: '',
    hour: '',
    minute: '',
    second: '',
  };

  parts.forEach(({ type, value }) => {
    if (type in dateObj) {
      dateObj[type] = value;
    }
  });

  return `${dateObj.year}-${dateObj.month}-${dateObj.day}T${dateObj.hour}:${dateObj.minute}:${dateObj.second}.000Z`;
}

/**
 * Get today's date in Singapore timezone (YYYY-MM-DD)
 */
export function getTodayInSingapore(): string {
  return getSingaporeNow().split('T')[0];
}

/**
 * Format date for display
 */
export function formatSingaporeDate(dateStr: string, format: string = 'short'): string {
  const date = new Date(dateStr);
  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Singapore',
  };

  if (format === 'short') {
    options.month = 'short';
    options.day = 'numeric';
    options.year = 'numeric';
  } else if (format === 'long') {
    options.weekday = 'long';
    options.month = 'long';
    options.day = 'numeric';
    options.year = 'numeric';
  } else if (format === 'time') {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hour12 = true;
  }

  return new Intl.DateTimeFormat('en-SG', options).format(date);
}

/**
 * Parse ISO date string
 */
export function parseSingaporeDate(dateString: string): Date {
  return new Date(dateString);
}

/**
 * Add days to a Singapore date (YYYY-MM-DD format)
 */
export function addDaysToSingaporeDate(dateStr: string, days: number): string {
  const date = new Date(dateStr + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().split('T')[0];
}

/**
 * Add weeks to a Singapore date
 */
export function addWeeksToSingaporeDate(dateStr: string, weeks: number): string {
  return addDaysToSingaporeDate(dateStr, weeks * 7);
}

/**
 * Get next month's same day in Singapore timezone
 */
export function addMonthToSingaporeDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().split('T')[0];
}

/**
 * Get next year's same day in Singapore timezone
 */
export function addYearToSingaporeDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00Z');
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().split('T')[0];
}

/**
 * Calculate next recurrence date based on pattern
 */
export function calculateNextRecurrenceDate(
  currentDate: string,
  pattern: 'daily' | 'weekly' | 'monthly' | 'yearly'
): string {
  switch (pattern) {
    case 'daily':
      return addDaysToSingaporeDate(currentDate, 1);
    case 'weekly':
      return addWeeksToSingaporeDate(currentDate, 1);
    case 'monthly':
      return addMonthToSingaporeDate(currentDate);
    case 'yearly':
      return addYearToSingaporeDate(currentDate);
    default:
      throw new Error(`Invalid recurrence pattern: ${pattern}`);
  }
}

/**
 * Check if date is in the past (Singapore timezone)
 */
export function isPastDate(dateStr: string): boolean {
  const today = getTodayInSingapore();
  return dateStr < today;
}

/**
 * Check if date is today (Singapore timezone)
 */
export function isToday(dateStr: string): boolean {
  return dateStr === getTodayInSingapore();
}

/**
 * Check if date is in the future (Singapore timezone)
 */
export function isFutureDate(dateStr: string): boolean {
  const today = getTodayInSingapore();
  return dateStr > today;
}
