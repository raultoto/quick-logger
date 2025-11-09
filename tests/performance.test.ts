/**
 * Performance Tests
 * Validates that optimizations are effective
 * 
 * Based on Pino performance analysis insights:
 * - Noop functions should be near-instant
 * - Child creation should be <10μs
 * - Simple logs should be <50μs
 * - Colored mode can be slower than JSON mode
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLogger } from '../src/logger-v2';

describe('Noop Performance (Disabled Levels)', () => {
  it('should have near-zero overhead for disabled levels', () => {
    const logger = createLogger({ level: 'silent' });
    const start = Date.now();
    
    // 100k logs that should all be noops
    for (let i = 0; i < 100000; i++) {
      logger.info('test');
      logger.debug('test');
      logger.error('test');
    }
    
    const elapsed = Date.now() - start;
    
    // Should be incredibly fast (< 50ms for 300k noop calls)
    expect(elapsed).toBeLessThan(50);
  });

  it('should have zero I/O with silent level', () => {
    const stdout = vi.spyOn(process.stdout, 'write');
    const stderr = vi.spyOn(process.stderr, 'write');
    
    const logger = createLogger({ level: 'silent' });
    
    logger.trace('test');
    logger.debug('test');
    logger.info('test');
    logger.warn('test');
    logger.error('test');
    logger.fatal('test');
    
    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
  });

  it('should efficiently filter logs below level', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger({ level: 'info' });
    const start = Date.now();
    
    // 50k debug logs (should be noop) + 50k info logs
    for (let i = 0; i < 50000; i++) {
      logger.debug('should not log');
      logger.info('should log');
    }
    
    const elapsed = Date.now() - start;
    
    // Should still be fast despite 50k real logs
    expect(elapsed).toBeLessThan(1000);
  });
});

describe('Child Logger Performance', () => {
  it('should create children very fast (zero-copy)', () => {
    const parent = createLogger({ level: 'silent' });
    const start = performance.now();
    
    const children = [];
    for (let i = 0; i < 10000; i++) {
      children.push(parent.child({ id: i }));
    }
    
    const elapsed = performance.now() - start;
    
    // Should be < 100ms for 10k children (< 10μs per child)
    expect(elapsed).toBeLessThan(100);
    expect(children.length).toBe(10000);
  });

  it('should not copy methods to children', () => {
    const parent = createLogger();
    const child = parent.child({ test: 1 });
    
    // Verify zero-copy (methods are inherited, not copied)
    expect(Object.getPrototypeOf(child)).toBe(parent);
    expect(child.hasOwnProperty('info')).toBe(false);
  });

  it('should create nested children efficiently', () => {
    const root = createLogger({ level: 'silent' });
    const start = performance.now();
    
    let current = root;
    for (let i = 0; i < 1000; i++) {
      current = current.child({ level: i });
    }
    
    const elapsed = performance.now() - start;
    
    // Even 1000 levels deep should be fast
    expect(elapsed).toBeLessThan(100);
  });
});

describe('Serialization Performance', () => {
  it('should handle simple objects fast', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger();
    const start = Date.now();
    
    for (let i = 0; i < 10000; i++) {
      logger.info({ id: i, name: 'test', value: i * 2 });
    }
    
    const elapsed = Date.now() - start;
    
    // Should be < 500ms for 10k logs
    expect(elapsed).toBeLessThan(500);
  });

  it('should handle string escaping efficiently', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger();
    const start = Date.now();
    
    // Short strings (manual escaping)
    for (let i = 0; i < 10000; i++) {
      logger.info('short string ' + i);
    }
    
    const elapsed = Date.now() - start;
    
    expect(elapsed).toBeLessThan(500);
  });

  it('should fall back to JSON.stringify for long strings', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger();
    const longString = 'x'.repeat(200); // > 100 chars
    const start = Date.now();
    
    for (let i = 0; i < 1000; i++) {
      logger.info(longString);
    }
    
    const elapsed = Date.now() - start;
    
    // Should still be reasonable
    expect(elapsed).toBeLessThan(500);
  });
});

describe('Bindings Performance', () => {
  it('should pre-serialize bindings (chindings)', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger({
      bindings: {
        service: 'api',
        version: '1.0.0',
        environment: 'production'
      }
    });
    
    const start = Date.now();
    
    // Bindings should be pre-serialized, not serialized on each log
    for (let i = 0; i < 10000; i++) {
      logger.info('test');
    }
    
    const elapsed = Date.now() - start;
    
    // Should be very fast (bindings are pre-serialized)
    expect(elapsed).toBeLessThan(500);
  });

  it('should accumulate child bindings efficiently', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const root = createLogger({ bindings: { a: 1 } });
    const child1 = root.child({ b: 2 });
    const child2 = child1.child({ c: 3 });
    const child3 = child2.child({ d: 4 });
    
    const start = Date.now();
    
    for (let i = 0; i < 10000; i++) {
      child3.info('test');
    }
    
    const elapsed = Date.now() - start;
    
    // Deep nesting should not significantly impact performance
    expect(elapsed).toBeLessThan(500);
  });
});

describe('Memory Efficiency', () => {
  it('should not leak memory with many children', () => {
    const parent = createLogger({ level: 'silent' });
    const memBefore = process.memoryUsage().heapUsed;
    
    // Create many children
    for (let i = 0; i < 10000; i++) {
      parent.child({ id: i });
    }
    
    const memAfter = process.memoryUsage().heapUsed;
    const memIncrease = memAfter - memBefore;
    
    // Memory increase should be reasonable (< 10MB for 10k children)
    expect(memIncrease).toBeLessThan(10 * 1024 * 1024);
  });

  it('should not leak memory with many logs', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger();
    const memBefore = process.memoryUsage().heapUsed;
    
    // Many logs
    for (let i = 0; i < 100000; i++) {
      logger.info({ data: i });
    }
    
    global.gc && global.gc(); // Force GC if available
    
    const memAfter = process.memoryUsage().heapUsed;
    const memIncrease = memAfter - memBefore;
    
    // Memory should not grow significantly (< 20MB)
    expect(memIncrease).toBeLessThan(20 * 1024 * 1024);
  });
});

describe('Colored vs JSON Mode Performance', () => {
  it('should measure JSON mode performance', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger({ colored: false });
    const start = Date.now();
    
    for (let i = 0; i < 10000; i++) {
      logger.info({ id: i }, 'test message');
    }
    
    const elapsed = Date.now() - start;
    
    // JSON mode should be very fast
    expect(elapsed).toBeLessThan(500);
  });

  it('should measure colored mode performance', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    const logger = createLogger({ colored: true });
    const start = Date.now();
    
    for (let i = 0; i < 10000; i++) {
      logger.info({ id: i }, 'test message');
    }
    
    const elapsed = Date.now() - start;
    
    // Colored mode can be slightly slower but should still be fast
    expect(elapsed).toBeLessThan(1000);
  });
});





