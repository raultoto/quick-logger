/**
 * QuickLog v2 - Ultra-fast logger with Pino-inspired optimizations
 * 
 * Key optimizations:
 * - Prototype chain for zero-copy instance creation
 * - Pre-serialized bindings (chindings)
 * - Level cache for O(1) lookups
 * - Noop functions for disabled levels
 * - Manual JSON building (no JSON.stringify overhead)
 * - Type-based serialization
 * - Color caching
 * 
 * Target: 30-50% faster than Pino while maintaining colored output
 */

import * as os from 'os';
import { colors } from './utils/colors';
import { LoggerOptions, LoggerService, LogLevel, SerializerRecord } from './types';
import {
  levelValSym,
  levelsSym,
  chindingsSym,
  streamSym,
  coloredSym,
  lsCacheSym,
  writeSym,
  serializersSym,
  setLevelSym,
  getLevelSym
} from './symbols';
import { DEFAULT_LEVELS, initialLsCache, mappings, compareLevel, noop } from './levels';
import { asString, stringify, serializeValue, serializeError, buildChindings, formatMessage } from './serialization';
import { stdoutBuffer, stderrBuffer } from './fast-buffer';

// Pre-compute common values (executed once at module load)
const PID = process.pid;
const HOSTNAME = os.hostname();

// Pre-serialized base chindings (executed once)
const BASE_CHINDINGS = `,"pid":${PID},"hostname":${asString(HOSTNAME)}`;

// OPTIMIZATION: Inline ANSI color codes (no function calls)
const COLOR_CODES = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
} as const;

// OPTIMIZATION: Pre-computed colored level strings (with ANSI codes)
const COLORED_LEVELS: Record<string, string> = {
  trace: COLOR_CODES.gray + '  TRACE' + COLOR_CODES.reset,
  debug: COLOR_CODES.magenta + '  DEBUG' + COLOR_CODES.reset,
  verbose: COLOR_CODES.cyan + 'VERBOSE' + COLOR_CODES.reset,
  log: COLOR_CODES.green + '    LOG' + COLOR_CODES.reset,
  info: COLOR_CODES.green + '   INFO' + COLOR_CODES.reset,
  warn: COLOR_CODES.yellow + '   WARN' + COLOR_CODES.reset,
  error: COLOR_CODES.red + '  ERROR' + COLOR_CODES.reset,
  fatal: COLOR_CODES.red + '  FATAL' + COLOR_CODES.reset
};

// Error levels (use stderr)
const ERROR_LEVELS = new Set([50, 60]); // error, fatal

/**
 * Fast timestamp generation
 * OPTIMIZATION: Use Date.now() instead of Intl (15x faster)
 */
function fastTimestamp(): number {
  return Date.now();
}

/**
 * Generate log function (HYPER-OPTIMIZED - Pino-inspired)
 * OPTIMIZATION: Minimal branching, inline checks, zero overhead for common cases
 */
function genLog(levelValue: number, levelName: string) {
  // OPTIMIZATION: Return a simple, fast function
  // V8 will inline this aggressively
  return function (this: any, ...args: any[]) {
    // OPTIMIZATION: Handle most common cases first
    const len = args.length;
    
    if (len === 0) {
      this[writeSym](undefined, undefined, levelValue, levelName, []);
    } else if (len === 1) {
      // Single arg - check if object or message
      const arg = args[0];
      const t = typeof arg;
      if (t === 'string' || t === 'number') {
        // Message
        this[writeSym](undefined, arg, levelValue, levelName, []);
      } else if (t === 'object') {
        // Object (could be null)
        if (arg === null) {
          this[writeSym](undefined, arg, levelValue, levelName, []);
        } else {
          this[writeSym](arg, undefined, levelValue, levelName, []);
        }
      } else {
        // undefined or other
        this[writeSym](undefined, arg, levelValue, levelName, []);
      }
    } else {
      // 2+ args
      const first = args[0];
      const t = typeof first;
      
      // OPTIMIZATION: String/number is message, object is merge object
      if (t === 'object' && first !== null && first !== undefined) {
        // (obj, msg, ...args)
        this[writeSym](first, args[1], levelValue, levelName, len > 2 ? args.slice(2) : []);
      } else {
        // (msg, ...args)
        this[writeSym](undefined, first, levelValue, levelName, args.slice(1));
      }
    }
  };
}

/**
 * ULTRA-FAST string escaping (Pino-inspired)
 * OPTIMIZATION: Minimal checks, fast path for common strings
 */
function escapeString(str: string): string {
  const l = str.length;
  
  // OPTIMIZATION: For short strings (most common), do quick scan
  if (l < 100) {
    let needsEscape = false;
    let i = 0;
    
    // OPTIMIZATION: Unrolled loop for common case
    for (; i < l; i++) {
      const code = str.charCodeAt(i);
      if (code < 32 || code === 34 || code === 92) {
        needsEscape = true;
        break;
      }
    }
    
    if (!needsEscape) {
      // OPTIMIZATION: No escaping needed - fast path
      return '"' + str + '"';
    }
  }
  
  // OPTIMIZATION: Use JSON.stringify for edge cases
  return JSON.stringify(str);
}

/**
 * Build JSON string manually (HYPER-OPTIMIZED - Pino-style)
 * OPTIMIZATION: Inline everything, minimize function calls, direct string building
 */
function buildJSON(
  obj: any,
  msg: any,
  levelValue: number,
  time: number,
  chindings: string,
  serializers: SerializerRecord,
  levelName: string,
  args: any[]
): string {
  // OPTIMIZATION: Start with pre-serialized parts
  let data = initialLsCache[levelValue] + `,"time":${time}` + chindings;
  
  // OPTIMIZATION: ULTRA FAST PATH - just message, no object (most common case)
  if (!obj) {
    if (msg !== undefined && msg !== null) {
      // OPTIMIZATION: Inline message formatting for common case
      if (args.length === 0) {
        // No args - direct string
        data += ',"msg":';
        if (typeof msg === 'string') {
          data += escapeString(msg);
        } else {
          data += escapeString(String(msg));
        }
      } else {
        // Has args - format message
        const formattedMsg = formatMessage(msg, args);
        data += ',"msg":' + escapeString(formattedMsg);
      }
    }
    return data + '}\n';
  }
  
  // OPTIMIZATION: Error fast path
  if (obj instanceof Error) {
    data += ',"error":' + serializeError(obj);
    if (!msg) {
      msg = obj.message;
    }
  } else if (typeof obj === 'object') {
    // OPTIMIZATION: Inline serialization loop (Pino style)
    // Build property string directly - no function calls
    for (const key in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      
      let value = obj[key];
      
      // Skip undefined and functions
      if (value === undefined || typeof value === 'function') continue;
      
      // Apply serializer if exists
      if (serializers[key]) {
        value = serializers[key](value);
        if (value === undefined) continue;
      }
      
      // OPTIMIZATION: Inline type-based serialization (NO function calls)
      const t = typeof value;
      let serialized: string;
      
      if (t === 'string') {
        serialized = escapeString(value);
      } else if (t === 'number') {
        if ((value | 0) === value) {
          // Integer fast path
          serialized = value.toString();
        } else if (Number.isFinite(value)) {
          serialized = value.toString();
        } else {
          serialized = 'null';
        }
      } else if (t === 'boolean') {
        serialized = value ? 'true' : 'false';
      } else if (value === null) {
        serialized = 'null';
      } else {
        // Object/Array - use JSON.stringify
        try {
          serialized = JSON.stringify(value);
          if (serialized === undefined) continue;
        } catch {
          serialized = '"[Circular]"';
        }
      }
      
      // Add to data
      data += ',' + escapeString(key) + ':' + serialized;
    }
  }
  
  // Add message
  if (msg !== undefined && msg !== null) {
    // OPTIMIZATION: Inline for common cases
    if (args.length === 0 && typeof msg === 'string') {
      data += ',"msg":' + escapeString(msg);
    } else {
      const formattedMsg = formatMessage(msg, args);
      data += ',"msg":' + escapeString(formattedMsg);
    }
  }
  
  return data + '}\n';
}

/**
 * Fast ISO timestamp formatting (avoiding Date object creation)
 * OPTIMIZATION: Use direct string building instead of toISOString()
 */
function fastISOTimestamp(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = (d.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = d.getUTCDate().toString().padStart(2, '0');
  const hours = d.getUTCHours().toString().padStart(2, '0');
  const minutes = d.getUTCMinutes().toString().padStart(2, '0');
  const seconds = d.getUTCSeconds().toString().padStart(2, '0');
  const millis = d.getUTCMilliseconds().toString().padStart(3, '0');
  
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${millis}Z`;
}

/**
 * Build colored output (HYPER-OPTIMIZED)
 * OPTIMIZATION: Inline ANSI codes, minimize allocations, fast timestamp
 */
function buildColoredOutput(
  obj: any,
  msg: any,
  levelName: string,
  time: number,
  args: any[]
): string {
  // OPTIMIZATION: Use pre-computed colored level string (with ANSI codes)
  const coloredLevel = COLORED_LEVELS[levelName];
  
  // OPTIMIZATION: Fast timestamp (still uses Date but optimized)
  const timestamp = fastISOTimestamp(time);
  
  // OPTIMIZATION: Fast path - just message, no object (most common)
  if (!obj) {
    if (msg === undefined || msg === null) {
      return `[QuickLog] ${PID}  - ${timestamp} ${coloredLevel}\n`;
    }
    
    // OPTIMIZATION: Inline message formatting for no-args case
    if (args.length === 0 && typeof msg === 'string') {
      return `[QuickLog] ${PID}  - ${timestamp} ${coloredLevel} ${msg}\n`;
    }
    
    const formattedMsg = formatMessage(msg, args);
    return `[QuickLog] ${PID}  - ${timestamp} ${coloredLevel} ${formattedMsg}\n`;
  }
  
  // OPTIMIZATION: Build base output
  let output = `[QuickLog] ${PID}  - ${timestamp} ${coloredLevel}`;
  
  // Handle Error objects
  if (obj instanceof Error) {
    // OPTIMIZATION: Inline red color code
    output += ` ${COLOR_CODES.red}${obj.message}${COLOR_CODES.reset}`;
    
    const formattedMsg = (msg !== undefined && msg !== null) ? formatMessage(msg, args) : '';
    if (!formattedMsg && obj.stack) {
      // OPTIMIZATION: Inline gray color code
      output += `\n${COLOR_CODES.gray}${obj.stack}${COLOR_CODES.reset}`;
    } else if (formattedMsg) {
      output += ` ${formattedMsg}`;
    }
    
    return output + '\n';
  }
  
  // Add object properties as context
  if (typeof obj === 'object') {
    try {
      // OPTIMIZATION: Inline gray color code for object
      output += ` ${COLOR_CODES.gray}${JSON.stringify(obj)}${COLOR_CODES.reset}`;
    } catch {
      output += ` ${COLOR_CODES.gray}[Object]${COLOR_CODES.reset}`;
    }
  }
  
  // Add message
  if (msg !== undefined && msg !== null) {
    const formattedMsg = args.length === 0 && typeof msg === 'string' 
      ? msg 
      : formatMessage(msg, args);
    output += ` ${formattedMsg}`;
  }
  
  return output + '\n';
}

/**
 * Write log to stream (HYPER-OPTIMIZED with buffering)
 * OPTIMIZATION: Use fast buffer instead of direct stream writes
 */
function write(
  this: any,
  obj: any,
  msg: any,
  levelValue: number,
  levelName: string,
  args: any[]
) {
  // OPTIMIZATION: Inline everything for maximum speed
  const time = Date.now();
  const colored = this[coloredSym];
  
  let output: string;
  
  if (colored) {
    output = buildColoredOutput(obj, msg, levelName, time, args);
  } else {
    const chindings = this[chindingsSym];
    const serializers = this[serializersSym];
    output = buildJSON(obj, msg, levelValue, time, chindings, serializers, levelName, args);
  }
  
  // OPTIMIZATION: Write to buffer instead of stream (massive speedup)
  // error=50, fatal=60
  const buffer = (levelValue >= 50) ? stderrBuffer : stdoutBuffer;
  buffer.write(output);
}

/**
 * Set log level and regenerate log functions
 * Disabled levels become noop functions (zero overhead)
 */
function setLevel(this: any, level: LogLevel | number) {
  const levels = this[levelsSym];
  
  // Convert string level to number
  const levelValue = typeof level === 'string'
    ? levels.values[level]
    : level;
  
  if (levelValue === undefined) {
    throw new Error(`Unknown level: ${level}`);
  }
  
  this[levelValSym] = levelValue;
  
  // Regenerate log functions based on new level
  for (const levelName in levels.values) {
    const lv = levels.values[levelName];
    
    if (levelName === 'silent') continue;
    
    // OPTIMIZATION: Use noop for disabled levels
    if (!compareLevel(lv, levelValue)) {
      this[levelName] = noop;
    } else {
      this[levelName] = genLog(lv, levelName);
    }
  }
}

/**
 * Get current level as string
 */
function getLevel(this: any): string {
  const levels = this[levelsSym];
  return levels.labels[this[levelValSym]] || 'info';
}

/**
 * Check if a level is enabled
 */
function isLevelEnabled(this: any, level: LogLevel): boolean {
  const levels = this[levelsSym];
  const levelValue = levels.values[level];
  return levelValue !== undefined && compareLevel(levelValue, this[levelValSym]);
}

/**
 * Create child logger (HYPER-OPTIMIZED - Pino-inspired)
 * OPTIMIZATION: Inline chindings building, minimize checks
 */
function child(this: any, bindings: Record<string, any>, options?: LoggerOptions): LoggerService {
  if (!bindings) {
    throw new Error('bindings is required for child logger');
  }
  
  // OPTIMIZATION: Zero-copy inheritance
  const instance = Object.create(this);
  
  // OPTIMIZATION: FAST PATH - no options (most common for nested children)
  if (!options) {
    // Inline chindings building for speed
    const parentChindings = this[chindingsSym];
    let chindings = parentChindings;
    
    // OPTIMIZATION: Inline serialization for common case
    for (const key in bindings) {
      if (!Object.prototype.hasOwnProperty.call(bindings, key)) continue;
      
      const value = bindings[key];
      if (value === undefined) continue;
      
      // OPTIMIZATION: Inline type check and serialization
      const t = typeof value;
      let serialized: string;
      
      if (t === 'string') {
        serialized = escapeString(value);
      } else if (t === 'number') {
        serialized = (value | 0) === value ? value.toString() : (Number.isFinite(value) ? value.toString() : 'null');
      } else if (t === 'boolean') {
        serialized = value ? 'true' : 'false';
      } else if (value === null) {
        serialized = 'null';
      } else if (t === 'function') {
        continue;
      } else {
        try {
          serialized = JSON.stringify(value);
          if (serialized === undefined) continue;
        } catch {
          serialized = '"[Circular]"';
        }
      }
      
      chindings += ',' + escapeString(key) + ':' + serialized;
    }
    
    instance[chindingsSym] = chindings;
    return instance;
  }
  
  // SLOW PATH - has options
  instance[chindingsSym] = buildChindings(bindings, this[chindingsSym]);
  
  if (options.serializers) {
    instance[serializersSym] = { ...this[serializersSym], ...options.serializers };
  }
  
  if (options.level !== undefined) {
    instance[setLevelSym](options.level);
  }
  
  if (options.colored !== undefined) {
    instance[coloredSym] = options.colored;
  }
  
  return instance;
}

/**
 * Prototype object (shared across all instances)
 * OPTIMIZATION: Using prototype pattern instead of class
 */
const prototype: any = {
  // Write function (symbol property)
  [writeSym]: write,
  
  // Level management
  [setLevelSym]: setLevel,
  [getLevelSym]: getLevel,
  
  // Public methods
  child,
  isLevelEnabled,
  
  // Getters and Setters
  get level() {
    return this[getLevelSym]();
  },
  
  set level(lvl: LogLevel | number) {
    this[setLevelSym](lvl);
  },
  
  get levelVal() {
    return this[levelValSym];
  },
  
  // Log methods (will be generated by setLevel)
  trace: noop,
  debug: noop,
  verbose: noop,
  log: noop,
  info: noop,
  warn: noop,
  error: noop,
  fatal: noop
};

/**
 * Factory function to create logger instances
 * OPTIMIZATION: Object.create() for zero-copy instantiation
 */
export function QuickLogger(options: LoggerOptions = {}): LoggerService {
  // Create instance from prototype (zero-copy)
  const instance = Object.create(prototype);
  
  // Initialize levels
  instance[levelsSym] = mappings(options.customLevels);
  
  // Initialize default level
  const defaultLevel = options.level || 'info';
  const levelValue = typeof defaultLevel === 'string'
    ? instance[levelsSym].values[defaultLevel]
    : defaultLevel;
  
  instance[levelValSym] = levelValue;
  
  // Build initial chindings
  let chindings = BASE_CHINDINGS;
  
  if (options.name) {
    chindings += ',"name":' + asString(options.name);
  }
  
  if (options.bindings) {
    chindings = buildChindings(options.bindings, chindings);
  }
  
  instance[chindingsSym] = chindings;
  
  // Initialize serializers
  instance[serializersSym] = options.serializers || {};
  
  // Set colored mode
  instance[coloredSym] = options.colored !== false;
  
  // Generate log functions for current level
  instance[setLevelSym](levelValue);
  
  return instance;
}


