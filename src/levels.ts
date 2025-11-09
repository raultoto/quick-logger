/**
 * Level definitions and comparison functions
 * Optimized for O(1) lookups and minimal overhead
 */

export interface LevelMapping {
  values: Record<string, number>;
  labels: Record<number, string>;
}

// Default log levels (compatible with Pino + common patterns)
export const DEFAULT_LEVELS = {
  fatal: 60,
  error: 50,
  warn: 40,
  info: 30,
  debug: 20,
  log: 30,   // Alias for info
  verbose: 10,
  trace: 10  // Alias for verbose
} as const;

// Create reverse mapping (number -> label)
const nums: Record<number, string> = {};
for (const level in DEFAULT_LEVELS) {
  const value = DEFAULT_LEVELS[level as keyof typeof DEFAULT_LEVELS];
  if (!nums[value]) {
    nums[value] = level;
  }
}

/**
 * Initial level string cache (pre-serialized)
 * Format: '{"level":30' (without closing brace for concatenation)
 */
export const initialLsCache: Record<number, string> = {};
for (const num in nums) {
  initialLsCache[num] = '{"level":' + num;
}

/**
 * Generate level-label mappings
 */
export function mappings(customLevels?: Record<string, number>): LevelMapping {
  const values: Record<string, number> = customLevels
    ? { ...DEFAULT_LEVELS, ...customLevels }
    : { ...DEFAULT_LEVELS };
  
  // Add silent level
  values.silent = Infinity;
  
  // Create labels mapping
  const labels: Record<number, string> = { Infinity: 'silent' };
  for (const level in values) {
    const value = values[level];
    if (!labels[value] || level === 'info' || level === 'verbose') {
      labels[value] = level;
    }
  }
  
  return { values, labels };
}

/**
 * Compare level values
 * Returns true if current level should be logged
 */
export function compareLevel(current: number, expected: number): boolean {
  return current >= expected;
}

/**
 * Noop function for disabled levels
 * V8 can inline and eliminate these calls
 */
export function noop(): void {}




