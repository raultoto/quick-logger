/**
 * Type definitions for QuickLog v2
 * High-performance logger with Pino-inspired optimizations
 */

export type LogLevel = 'trace' | 'debug' | 'verbose' | 'log' | 'info' | 'warn' | 'error' | 'fatal';

export type Serializer = (value: any) => any;

export interface LoggerOptions {
  /**
   * Logger name/context (pre-serialized in chindings)
   */
  name?: string;
  
  /**
   * Minimum log level (logs below this will use noop)
   */
  level?: LogLevel | number;
  
  /**
   * Enable colored output (default: true)
   * Disabling colors provides Pino-compatible JSON output
   */
  colored?: boolean;
  
  /**
   * Show timestamp with time diff
   */
  timestamp?: boolean;
  
  /**
   * Custom serializers for specific keys
   */
  serializers?: Record<string, Serializer>;
  
  /**
   * Base bindings (pre-serialized into chindings)
   */
  bindings?: Record<string, any>;
  
  /**
   * Custom log levels (merged with defaults)
   */
  customLevels?: Record<string, number>;
}

export interface LoggerService {
  // Standard log methods
  // Support multiple signatures:
  // - logger.info(msg, ...args) - message with formatting
  // - logger.info(obj, msg, ...args) - object + message with formatting
  // - logger.info(obj) - just object
  trace(...args: any[]): void;
  debug(...args: any[]): void;
  verbose(...args: any[]): void;
  log(...args: any[]): void;
  info(...args: any[]): void;
  warn(...args: any[]): void;
  error(...args: any[]): void;
  fatal(...args: any[]): void;
  
  // Child logger creation (zero-copy with Object.create)
  child(bindings: Record<string, any>, options?: LoggerOptions): LoggerService;
  
  // Level management
  readonly level: string;
  readonly levelVal: number;
  setLevel(level: LogLevel | number): void;
  isLevelEnabled(level: LogLevel): boolean;
}

/**
 * Internal serializer record type
 */
export type SerializerRecord = Record<string, Serializer>;