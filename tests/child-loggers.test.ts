/**
 * Child Logger Tests
 * Based on Pino's 147 child logger tests
 * 
 * Key insights from analysis:
 * - Child loggers are the #1 most-used pattern
 * - MUST be zero-copy (Object.create)
 * - Bindings should be pre-serialized (chindings)
 * - Should inherit all parent properties
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLogger } from '../src/logger-v2';

describe('Child Logger Creation', () => {
  it('should create child logger with bindings', () => {
    const parent = createLogger();
    const child = parent.child({ requestId: '123' });
    
    expect(child).toBeDefined();
    expect(child.level).toBe(parent.level);
  });

  it('should inherit parent level', () => {
    const parent = createLogger({ level: 'debug' });
    const child = parent.child({ module: 'auth' });
    
    expect(child.level).toBe('debug');
    expect(child.levelVal).toBe(20);
  });

  it('should allow overriding level', () => {
    const parent = createLogger({ level: 'info' });
    const child = parent.child({ module: 'auth' }, { level: 'debug' });
    
    expect(parent.level).toBe('info');
    expect(child.level).toBe('debug');
  });

  it('should support deeply nested children', () => {
    const root = createLogger({ name: 'app' });
    const child1 = root.child({ service: 'api' });
    const child2 = child1.child({ module: 'auth' });
    const child3 = child2.child({ userId: 123 });
    const child4 = child3.child({ requestId: 'abc' });
    
    expect(child4).toBeDefined();
    expect(child4.level).toBe(root.level);
  });

  it('should throw error if bindings are missing', () => {
    const parent = createLogger();
    
    expect(() => {
      parent.child(undefined as any);
    }).toThrow();
  });
});

describe('Child Logger Bindings', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stdout.mockClear();
  });

  it('should include parent and child bindings', () => {
    const parent = createLogger({ 
      colored: false,
      bindings: { service: 'api' }
    });
    const child = parent.child({ userId: 123 });
    
    child.info('test');
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.service).toBe('api');
    expect(json.userId).toBe(123);
  });

  it('should accumulate bindings through chain', () => {
    const root = createLogger({ 
      colored: false,
      name: 'app'
    });
    const child1 = root.child({ layer: 'api' });
    const child2 = child1.child({ module: 'auth' });
    const child3 = child2.child({ userId: 456 });
    
    child3.info('test');
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.name).toBe('app');
    expect(json.layer).toBe('api');
    expect(json.module).toBe('auth');
    expect(json.userId).toBe(456);
  });

  it('should override parent bindings with same key', () => {
    const parent = createLogger({ 
      colored: false,
      bindings: { version: 1 }
    });
    const child = parent.child({ version: 2 });
    
    child.info('test');
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    // Last binding wins
    expect(json.version).toBe(2);
  });

  it('should support various binding types', () => {
    const parent = createLogger({ colored: false });
    const child = parent.child({
      string: 'text',
      number: 42,
      boolean: true,
      null: null,
      object: { nested: 'value' },
      array: [1, 2, 3]
    });
    
    child.info('test');
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.string).toBe('text');
    expect(json.number).toBe(42);
    expect(json.boolean).toBe(true);
    expect(json.null).toBe(null);
    expect(json.object).toEqual({ nested: 'value' });
    expect(json.array).toEqual([1, 2, 3]);
  });
});

describe('Child Logger Inheritance', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stdout.mockClear();
  });

  it('should inherit parent serializers', () => {
    const parent = createLogger({ 
      colored: false,
      serializers: {
        user: (user: any) => ({ id: user.id })
      }
    });
    
    const child = parent.child({ module: 'auth' });
    
    child.info({ user: { id: 1, password: 'secret' } });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.user).toEqual({ id: 1 });
    expect(json.user.password).toBeUndefined();
  });

  it('should merge serializers with parent', () => {
    const parent = createLogger({ 
      colored: false,
      serializers: {
        user: (u: any) => ({ id: u.id })
      }
    });
    
    const child = parent.child(
      { module: 'auth' },
      { 
        serializers: {
          request: (r: any) => ({ method: r.method })
        }
      }
    );
    
    child.info({ 
      user: { id: 1, password: 'secret' },
      request: { method: 'GET', headers: {} }
    });
    
    const output = stdout.mock.calls[0][0];
    const json = JSON.parse(output.trim());
    
    expect(json.user).toEqual({ id: 1 });
    expect(json.request).toEqual({ method: 'GET' });
  });

  it('should respect parent colored mode', () => {
    const parent = createLogger({ colored: false });
    const child = parent.child({ module: 'auth' });
    
    child.info('test');
    
    const output = stdout.mock.calls[0][0];
    
    // Should be JSON (not colored)
    expect(() => JSON.parse(output.trim())).not.toThrow();
  });

  it('should allow child to override colored mode', () => {
    const parent = createLogger({ colored: true });
    const child = parent.child({ module: 'auth' }, { colored: false });
    
    child.info('test');
    
    const output = stdout.mock.calls[0][0];
    
    // Should be JSON (not colored)
    expect(() => JSON.parse(output.trim())).not.toThrow();
  });
});

describe('Child Logger Performance (Zero-Copy)', () => {
  it('should use Object.create for zero-copy inheritance', () => {
    const parent = createLogger();
    const child = parent.child({ test: 1 });
    
    // Child should inherit from parent via prototype chain
    expect(Object.getPrototypeOf(child)).toBe(parent);
  });

  it('should not copy methods to child', () => {
    const parent = createLogger();
    const child = parent.child({ test: 1 });
    
    // Methods should be shared, not copied
    expect(child.hasOwnProperty('info')).toBe(false);
    expect(child.hasOwnProperty('error')).toBe(false);
  });

  it('should create thousands of children efficiently', () => {
    const parent = createLogger({ level: 'silent' });
    const start = Date.now();
    
    const children = [];
    for (let i = 0; i < 10000; i++) {
      children.push(parent.child({ id: i }));
    }
    
    const elapsed = Date.now() - start;
    
    // Should be very fast (< 100ms for 10k children)
    expect(elapsed).toBeLessThan(100);
    expect(children.length).toBe(10000);
  });
});

describe('Child Logger Level Changes', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stdout.mockClear();
  });

  it('should not affect parent when child level changes', () => {
    const parent = createLogger({ level: 'info' });
    const child = parent.child({ test: 1 });
    
    child.level = 'debug';
    
    expect(parent.level).toBe('info');
    expect(child.level).toBe('debug');
    
    parent.debug('parent debug');
    child.debug('child debug');
    
    // Only child debug should log
    expect(stdout).toHaveBeenCalledTimes(1);
  });

  it('should not affect child when parent level changes', () => {
    const parent = createLogger({ level: 'info' });
    const child = parent.child({ test: 1 }, { level: 'debug' });
    
    parent.level = 'error';
    
    expect(parent.level).toBe('error');
    expect(child.level).toBe('debug');
    
    parent.info('parent info');
    child.info('child info');
    
    // Only child info should log
    expect(stdout).toHaveBeenCalledTimes(1);
  });
});

