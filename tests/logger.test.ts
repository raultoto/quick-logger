/**
 * Basic Logger Tests
 * Covers instantiation, basic logging, and core functionality
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLogger } from '../src/logger-v2';

describe('Logger Instantiation', () => {
  it('should create logger with default options', () => {
    const logger = createLogger();
    
    expect(logger).toBeDefined();
    expect(logger.level).toBe('info');
    expect(logger.levelVal).toBe(30);
  });

  it('should create logger with custom level', () => {
    const logger = createLogger({ level: 'debug' });
    
    expect(logger.level).toBe('debug');
    expect(logger.levelVal).toBe(20);
  });

  it('should create logger with custom name', () => {
    const logger = createLogger({ name: 'my-app' });
    
    expect(logger).toBeDefined();
  });

  it('should create logger with colored output disabled', () => {
    const logger = createLogger({ colored: false });
    
    expect(logger).toBeDefined();
  });

  it('should create logger with bindings', () => {
    const logger = createLogger({ 
      bindings: { userId: 123, service: 'api' }
    });
    
    expect(logger).toBeDefined();
  });

  it('should throw error for invalid level', () => {
    expect(() => {
      const logger = createLogger({ level: 'invalid' as any });
    }).toThrow();
  });
});

describe('Basic Logging', () => {
  let stdout: any;
  let stderr: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    stdout.mockClear();
    stderr.mockClear();
  });

  it('should log simple message', () => {
    const logger = createLogger();
    logger.info('test message');
    
    expect(stdout).toHaveBeenCalledTimes(1);
    const output = stdout.mock.calls[0][0];
    expect(output).toContain('test message');
  });

  it('should log object with message', () => {
    const logger = createLogger();
    logger.info({ user: 'john' }, 'user logged in');
    
    expect(stdout).toHaveBeenCalledTimes(1);
    const output = stdout.mock.calls[0][0];
    expect(output).toContain('user logged in');
  });

  it('should log only object', () => {
    const logger = createLogger();
    logger.info({ data: 'test' });
    
    expect(stdout).toHaveBeenCalledTimes(1);
  });

  it('should handle undefined gracefully', () => {
    const logger = createLogger();
    logger.info(undefined);
    
    expect(stdout).toHaveBeenCalledTimes(1);
  });

  it('should handle null gracefully', () => {
    const logger = createLogger();
    logger.info(null);
    
    expect(stdout).toHaveBeenCalledTimes(1);
  });

  it('should log Error objects', () => {
    const logger = createLogger();
    const error = new Error('Something went wrong');
    logger.error(error);
    
    expect(stderr).toHaveBeenCalledTimes(1);
    const output = stderr.mock.calls[0][0];
    expect(output).toContain('Something went wrong');
  });
});

describe('Log Levels', () => {
  let stdout: any;
  let stderr: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    stdout.mockClear();
    stderr.mockClear();
  });

  it('should respect minimum log level (info)', () => {
    const logger = createLogger({ level: 'info' });
    
    logger.trace('trace');
    logger.debug('debug');
    logger.info('info');
    logger.warn('warn');
    logger.error('error');
    
    // Only info, warn, error should log
    expect(stdout).toHaveBeenCalledTimes(2); // info, warn
    expect(stderr).toHaveBeenCalledTimes(1); // error
  });

  it('should respect minimum log level (debug)', () => {
    const logger = createLogger({ level: 'debug' });
    
    logger.trace('trace');
    logger.debug('debug');
    logger.info('info');
    
    // trace should not log, debug and info should
    expect(stdout).toHaveBeenCalledTimes(2);
  });

  it('should log all levels when level is trace', () => {
    const logger = createLogger({ level: 'trace' });
    
    logger.trace('trace');
    logger.debug('debug');
    logger.verbose('verbose');
    logger.info('info');
    logger.warn('warn');
    
    expect(stdout).toHaveBeenCalledTimes(5);
  });

  it('should log nothing when level is silent', () => {
    const logger = createLogger({ level: 'silent' });
    
    logger.fatal('fatal');
    logger.error('error');
    logger.warn('warn');
    logger.info('info');
    logger.debug('debug');
    logger.trace('trace');
    
    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
  });

  it('should use stderr for error and fatal', () => {
    const logger = createLogger({ level: 'error' });
    
    logger.error('error message');
    logger.fatal('fatal message');
    
    expect(stderr).toHaveBeenCalledTimes(2);
    expect(stdout).not.toHaveBeenCalled();
  });
});

describe('Level Management', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stdout.mockClear();
  });

  it('should change level dynamically', () => {
    const logger = createLogger({ level: 'info' });
    
    logger.debug('should not log');
    expect(stdout).not.toHaveBeenCalled();
    
    logger.level = 'debug';
    logger.debug('should log now');
    expect(stdout).toHaveBeenCalledTimes(1);
  });

  it('should get current level', () => {
    const logger = createLogger({ level: 'warn' });
    
    expect(logger.level).toBe('warn');
    expect(logger.levelVal).toBe(40);
  });

  it('should check if level is enabled', () => {
    const logger = createLogger({ level: 'info' });
    
    expect(logger.isLevelEnabled('trace')).toBe(false);
    expect(logger.isLevelEnabled('debug')).toBe(false);
    expect(logger.isLevelEnabled('info')).toBe(true);
    expect(logger.isLevelEnabled('warn')).toBe(true);
    expect(logger.isLevelEnabled('error')).toBe(true);
  });
});

describe('JSON Output', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stdout.mockClear();
  });

  it('should output valid JSON when colored is false', () => {
    const logger = createLogger({ colored: false });
    logger.info({ test: 'data' }, 'test message');
    
    const output = stdout.mock.calls[0][0];
    
    // Remove newline and parse
    const json = JSON.parse(output.trim());
    
    expect(json.level).toBe(30);
    expect(json.msg).toBe('test message');
    expect(json.test).toBe('data');
    expect(json.pid).toBeDefined();
    expect(json.hostname).toBeDefined();
    expect(json.time).toBeDefined();
  });

  it('should include pid and hostname in output', () => {
    const logger = createLogger({ colored: false });
    logger.info('test');
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.pid).toBe(process.pid);
    expect(typeof json.hostname).toBe('string');
  });

  it('should include timestamp', () => {
    const logger = createLogger({ colored: false });
    const before = Date.now();
    logger.info('test');
    const after = Date.now();
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.time).toBeGreaterThanOrEqual(before);
    expect(json.time).toBeLessThanOrEqual(after);
  });
});

