/**
 * Serializer Tests
 * Based on Pino's 191 serializer tests
 * 
 * Key insights:
 * - Serializers are 2nd most-used feature
 * - Should be lazy (only applied if key exists)
 * - Should support auto-detection patterns
 * - Error serialization is special case
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLogger } from '../src/logger-v2';

describe('Basic Serializers', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  it('should apply serializer to matching key', () => {
    const logger = createLogger({
      colored: false,
      serializers: {
        user: (user: any) => ({ id: user.id, name: user.name })
      }
    });
    
    logger.info({ 
      user: { id: 1, name: 'John', password: 'secret', email: 'john@test.com' }
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.user).toEqual({ id: 1, name: 'John' });
    expect(json.user.password).toBeUndefined();
    expect(json.user.email).toBeUndefined();
  });

  it('should not apply serializer if key does not exist', () => {
    let called = false;
    const logger = createLogger({
      colored: false,
      serializers: {
        user: (user: any) => {
          called = true;
          return user;
        }
      }
    });
    
    logger.info({ data: 'test' });
    
    expect(called).toBe(false);
  });

  it('should apply multiple serializers', () => {
    const logger = createLogger({
      colored: false,
      serializers: {
        user: (u: any) => ({ id: u.id }),
        request: (r: any) => ({ method: r.method })
      }
    });
    
    logger.info({
      user: { id: 1, password: 'secret' },
      request: { method: 'GET', headers: { auth: 'token' } }
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.user).toEqual({ id: 1 });
    expect(json.request).toEqual({ method: 'GET' });
  });

  it('should handle serializer returning undefined', () => {
    const logger = createLogger({
      colored: false,
      serializers: {
        sensitive: () => undefined
      }
    });
    
    logger.info({ sensitive: 'secret data', public: 'visible' });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.sensitive).toBeUndefined();
    expect(json.public).toBe('visible');
  });

  it('should handle serializer errors gracefully', () => {
    const logger = createLogger({
      colored: false,
      serializers: {
        bad: () => { throw new Error('Serializer error'); }
      }
    });
    
    // Should not crash
    expect(() => {
      logger.info({ bad: 'data', good: 'data' });
    }).not.toThrow();
  });
});

describe('Error Serialization', () => {
  let stdout: any;
  let stderr: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  it('should serialize Error objects', () => {
    const logger = createLogger({ colored: false });
    const error = new Error('Test error');
    
    logger.error(error);
    
    const output = stderr.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.error).toBeDefined();
    expect(json.error.message).toBe('Test error');
    expect(json.error.type).toBe('Error');
    expect(json.error.stack).toBeDefined();
  });

  it('should use error message as log message', () => {
    const logger = createLogger({ colored: false });
    const error = new Error('Something failed');
    
    logger.error(error);
    
    const output = stderr.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.msg).toBe('Something failed');
  });

  it('should handle Error with custom properties', () => {
    const logger = createLogger({ colored: false });
    const error: any = new Error('Test');
    error.code = 'ENOENT';
    error.statusCode = 404;
    
    logger.error(error);
    
    const output = stderr.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.error).toBeDefined();
  });

  it('should handle custom Error types', () => {
    class CustomError extends Error {
      constructor(message: string, public code: string) {
        super(message);
        this.name = 'CustomError';
      }
    }
    
    const logger = createLogger({ colored: false });
    const error = new CustomError('Custom error', 'E_CUSTOM');
    
    logger.error(error);
    
    const output = stderr.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.error.type).toBe('CustomError');
    expect(json.error.message).toBe('Custom error');
  });
});

describe('Serializer Performance', () => {
  it('should be lazy (not called if key does not exist)', () => {
    let callCount = 0;
    const logger = createLogger({
      level: 'silent',
      serializers: {
        user: (u: any) => {
          callCount++;
          return u;
        }
      }
    });
    
    // Log without 'user' key
    for (let i = 0; i < 1000; i++) {
      logger.info({ data: i });
    }
    
    expect(callCount).toBe(0);
  });

  it('should efficiently handle thousands of logs with serializers', () => {
    const logger = createLogger({
      level: 'silent',
      serializers: {
        user: (u: any) => ({ id: u.id })
      }
    });
    
    const start = Date.now();
    
    for (let i = 0; i < 10000; i++) {
      logger.info({ user: { id: i, password: 'secret' } });
    }
    
    const elapsed = Date.now() - start;
    
    // Should be fast even with serializers
    expect(elapsed).toBeLessThan(500);
  });
});

describe('Complex Serialization', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  it('should serialize nested objects', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({
      user: {
        profile: {
          address: {
            city: 'New York'
          }
        }
      }
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.user.profile.address.city).toBe('New York');
  });

  it('should serialize arrays', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ items: [1, 2, 3, 4, 5] });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.items).toEqual([1, 2, 3, 4, 5]);
  });

  it('should handle null and undefined correctly', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ 
      nullValue: null,
      undefinedValue: undefined,
      defined: 'value'
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.nullValue).toBe(null);
    expect(json.undefinedValue).toBeUndefined();
    expect(json.defined).toBe('value');
  });

  it('should handle NaN and Infinity', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ 
      nan: NaN,
      infinity: Infinity,
      negInfinity: -Infinity
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    // NaN and Infinity should be converted to null (JSON spec)
    expect(json.nan).toBe(null);
    expect(json.infinity).toBe(null);
    expect(json.negInfinity).toBe(null);
  });

  it('should skip function properties', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ 
      func: () => {},
      value: 'test'
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.func).toBeUndefined();
    expect(json.value).toBe('test');
  });
});





