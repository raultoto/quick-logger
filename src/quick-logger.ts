import { LogLevel, LoggerOptions, LoggerService } from './types';
import { colors } from './utils/colors';

const DEFAULT_LOG_LEVELS = new Set(['log', 'error', 'warn', 'debug', 'verbose', 'fatal', 'info']);
const ERROR_LEVELS = new Set(['error', 'fatal']);

// Cache common values
const processId = process.pid.toString();
const pidPrefix = `[QuickLogger] ${processId}  - `;
const cachedGreenPidPrefix = colors.green(pidPrefix);

const LOG_LEVEL_COLORS = {
  log: colors.green,
  info: colors.green,
  error: colors.red,
  warn: colors.yellow,
  debug: colors.magenta,
  verbose: colors.cyan,
  fatal: colors.red,
};

const PADDED_LEVELS = new Map(
  Object.keys(LOG_LEVEL_COLORS).map(level => [
    level,
    level.toUpperCase().padStart(7)
  ])
);

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

const datePartsArray = Array.from({ length: 10 });

export class QuickLogger implements LoggerService {
  private static lastTimestamp?: number;
  private readonly context?: string;
  private logLevels: Set<LogLevel>;
  private readonly timestampEnabled: boolean;
  private readonly contextPrefix: string;

  constructor(options: LoggerOptions = {}) {
    this.logLevels = new Set<LogLevel>(options.logLevels as LogLevel[] ?? DEFAULT_LOG_LEVELS);
    this.timestampEnabled = options.timestamp ?? false;
    this.context = options.context;
    this.contextPrefix = options.context ? colors.yellow(`[${options.context}] `) : '';
  }

  private isLevelEnabled(level: LogLevel): boolean {
    return this.logLevels.has(level);
  }

  private getTimestamp(): string {
    const now = new Date();
    const parts = dateTimeFormatter.formatToParts(now);
    
    let i = 0;
    for (const part of parts) {
      datePartsArray[i++] = part.value;
    }

    return `${datePartsArray[4]}-${datePartsArray[2]}-${datePartsArray[0]} ${datePartsArray[6]}:${datePartsArray[7]}:${datePartsArray[8]}`;
  }

  private stringifyParam(param: any): string {
    if (param === undefined || param === null) return '';
    
    if (param instanceof Error) {
      return param.stack || param.message;
    }

    if (typeof param === 'object') {
      try {
        return '\nObject:\n' + JSON.stringify(param, (key, value) =>
          typeof value === 'bigint' ? value.toString() : value
        , 2);
      } catch {
        return '[Circular]';
      }
    }

    return String(param);
  }

  private formatMessage(level: LogLevel, message: any, params: any[] = []): string {
    const parts = [
      cachedGreenPidPrefix,
      this.getTimestamp(),
      ' ',
      LOG_LEVEL_COLORS[level](PADDED_LEVELS.get(level)!),
      ' '
    ];

    if (this.contextPrefix) {
      parts.push(this.contextPrefix);
    }

    // Add main message
    parts.push(this.stringifyParam(message));

    // Add additional parameters
    for (const param of params) {
      if (typeof param === 'string') {
        parts.push(' ', param);
      } else if (param && typeof param === 'object') {
        parts.push(this.stringifyParam(param));
      }
    }

    if (this.timestampEnabled && QuickLogger.lastTimestamp) {
      const diff = Date.now() - QuickLogger.lastTimestamp;
      parts.push(colors.yellow(` +${diff}ms`));
    }

    QuickLogger.lastTimestamp = Date.now();
    parts.push('\n');

    return parts.join('');
  }

  private writeLog(level: LogLevel, message: any, params: any[] = []): void {
    if (!this.isLevelEnabled(level)) return;

    // Extract context if it's the last parameter and a string
    let contextOverride: string | undefined;
    if (params.length > 0 && typeof params[params.length - 1] === 'string') {
      contextOverride = params.pop() as string;
    }

    // Handle context in objects
    const objectsWithContext = params.find(param => 
      param && typeof param === 'object' && 'context' in param
    );
    if (objectsWithContext?.context) {
      contextOverride = objectsWithContext.context;
    }

    const stream = ERROR_LEVELS.has(level) ? process.stderr : process.stdout;
    stream.write(this.formatMessage(level, message, params));
  }

  log(message: any, ...optionalParams: any[]): void {
    this.writeLog('log', message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]): void {
    this.writeLog('error', message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]): void {
    this.writeLog('warn', message, optionalParams);
  }

  debug(message: any, ...optionalParams: any[]): void {
    this.writeLog('debug', message, optionalParams);
  }

  verbose(message: any, ...optionalParams: any[]): void {
    this.writeLog('verbose', message, optionalParams);
  }

  fatal(message: any, ...optionalParams: any[]): void {
    this.writeLog('fatal', message, optionalParams);
  }

  info(message: any, ...optionalParams: any[]): void {
    this.writeLog('info', message, optionalParams);
  }

  setLogLevels(levels: LogLevel[]): void {
    this.logLevels = new Set(levels);
  }
}