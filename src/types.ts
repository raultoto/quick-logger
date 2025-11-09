export type LogLevel = 'log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal' | 'info';

export interface LoggerOptions {
  context?: string;
  logLevels?: LogLevel[];
  timestamp?: boolean;
}

export interface LoggerService {
  log(message: any, ...optionalParams: any[]): void;
  error(message: any, ...optionalParams: any[]): void;
  warn(message: any, ...optionalParams: any[]): void;
  debug?(message: any, ...optionalParams: any[]): void;
  verbose?(message: any, ...optionalParams: any[]): void;
  fatal?(message: any, ...optionalParams: any[]): void;
  info?(message: any, ...optionalParams: any[]): void;
  setLogLevels?(levels: LogLevel[]): void;
}