/**
 * Circular Reference Tests
 * Based on Pino's 11 circular reference tests
 * 
 * Key insight from analysis:
 * - Rare but real (0.1% cases)
 * - Two-tier strategy: fast path then safe fallback
 * - Should not crash, handle gracefully
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createLogger } from '../src/logger-v2';

describe('Circular References', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  it('should handle self-referencing object', () => {
    const logger = createLogger({ colored: false });
    const obj: any = { a: 'b' };
    obj.self = obj;
    
    expect(() => {
      logger.info({ data: obj });
    }).not.toThrow();
    
    expect(stdout).toHaveBeenCalled();
  });

  it('should handle mutually referencing objects', () => {
    const logger = createLogger({ colored: false });
    const obj1: any = { name: 'obj1' };
    const obj2: any = { name: 'obj2' };
    obj1.ref = obj2;
    obj2.ref = obj1;
    
    expect(() => {
      logger.info({ data: obj1 });
    }).not.toThrow();
  });

  it('should handle circular array', () => {
    const logger = createLogger({ colored: false });
    const arr: any[] = [1, 2, 3];
    arr.push(arr);
    
    expect(() => {
      logger.info({ arr });
    }).not.toThrow();
  });

  it('should mark circular references with [Circular]', () => {
    const logger = createLogger({ colored: false });
    const obj: any = { a: 'value' };
    obj.circular = obj;
    
    logger.info({ data: obj });
    
    const output = stdout.mock.calls[0][0];
    expect(output).toContain('[Circular]');
  });

  it('should handle deep circular references', () => {
    const logger = createLogger({ colored: false });
    const obj: any = {
      level1: {
        level2: {
          level3: {
            data: 'test'
          }
        }
      }
    };
    obj.level1.level2.level3.backToRoot = obj;
    
    expect(() => {
      logger.info({ data: obj });
    }).not.toThrow();
  });

  it('should handle circular references in arrays', () => {
    const logger = createLogger({ colored: false });
    const obj: any = { items: [] };
    obj.items.push({ parent: obj });
    
    expect(() => {
      logger.info(obj);
    }).not.toThrow();
  });

  it('should maintain performance with non-circular objects', () => {
    const logger = createLogger({ level: 'silent', colored: false });
    const start = Date.now();
    
    // Log many non-circular objects
    for (let i = 0; i < 10000; i++) {
      logger.info({ 
        data: { nested: { value: i } }
      });
    }
    
    const elapsed = Date.now() - start;
    
    // Fast path should be very fast
    expect(elapsed).toBeLessThan(500);
  });
});

describe('Complex Circular Scenarios', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  it('should handle object with circular and non-circular properties', () => {
    const logger = createLogger({ colored: false });
    const obj: any = {
      name: 'test',
      id: 123,
      data: { value: 'normal' }
    };
    obj.self = obj;
    
    expect(() => {
      logger.info(obj);
    }).not.toThrow();
    
    const output = stdout.mock.calls[0][0];
    // Should still log non-circular properties
    expect(output).toContain('test');
    expect(output).toContain('123');
  });

  it('should handle circular references with Error objects', () => {
    const logger = createLogger({ colored: false });
    const error: any = new Error('Test error');
    error.context = { error }; // Circular reference
    
    expect(() => {
      logger.error(error);
    }).not.toThrow();
  });
});

describe('BigInt Support', () => {
  let stdout: any;
  
  beforeEach(() => {
    stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  it('should serialize BigInt values', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ bigNum: BigInt(9007199254740991) });
    
    const output = stdout.mock.calls[0][0];
    
    // BigInt should be converted to string
    expect(output).toContain('9007199254740991');
  });

  it('should handle very large BigInt', () => {
    const logger = createLogger({ colored: false });
    
    logger.info({ 
      huge: BigInt('12345678901234567890123456789') 
    });
    
    expect(() => {
      stdout.mock.calls[0][0];
    }).not.toThrow();
  });
});





