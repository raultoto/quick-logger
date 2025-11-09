import { Bench } from 'tinybench';
import pino from 'pino';
import { createLogger } from '../src/logger-v2';

const BENCHMARK_CONFIG = {
  time: 500,
  warmupIterations: 5,
  warmupTime: 100,
  iterations: 10
};

const nullStream = { write: () => true };
const pinoLogger = pino({ level: 'info' }, nullStream as any);
const quickLogger = createLogger({ level: 'info', colored: false });

const originalStdout = process.stdout.write;
const originalStderr = process.stderr.write;
process.stdout.write = () => true;
process.stderr.write = () => true;

const smallObject = {
  userId: 12345,
  action: 'login',
  timestamp: Date.now()
};

const mediumUser = {
  id: 12345,
  username: 'john_doe',
  email: 'john@example.com',
  profile: {
    firstName: 'John',
    lastName: 'Doe',
    age: 30,
    address: {
      street: '123 Main St',
      city: 'San Francisco',
      state: 'CA',
      zip: '94105',
      country: 'USA'
    }
  },
  preferences: {
    theme: 'dark',
    notifications: true,
    language: 'en-US',
    timezone: 'America/Los_Angeles'
  },
  metadata: {
    lastLogin: new Date().toISOString(),
    loginCount: 1523,
    devices: ['mobile', 'desktop', 'tablet']
  }
};

const largePayload = {
  transaction: {
    id: 'txn-abc-123-xyz-789',
    type: 'purchase',
    amount: 1299.99,
    currency: 'USD',
    status: 'completed',
    customer: mediumUser,
    items: Array.from({ length: 20 }, (_, i) => ({
      id: `item-${i}`,
      name: `Product ${i}`,
      quantity: Math.floor(Math.random() * 5) + 1,
      price: Math.random() * 100,
      metadata: {
        category: 'electronics',
        brand: 'BrandName',
        sku: `SKU-${i}-${Math.random().toString(36).substr(2, 9)}`
      }
    })),
    payment: {
      method: 'credit_card',
      last4: '4242',
      brand: 'visa',
      expiryMonth: 12,
      expiryYear: 2025
    },
    shipping: {
      address: mediumUser.profile.address,
      method: 'express',
      trackingNumber: 'TRK-' + Math.random().toString(36).substr(2, 15),
      estimatedDelivery: new Date(Date.now() + 86400000 * 3).toISOString()
    }
  }
};

const httpRequest = {
  method: 'POST',
  url: '/api/v1/transactions/process',
  headers: {
    'content-type': 'application/json',
    'authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'accept': 'application/json',
    'accept-encoding': 'gzip, deflate, br',
    'x-request-id': 'req-' + Math.random().toString(36).substr(2, 15),
    'x-correlation-id': 'corr-' + Math.random().toString(36).substr(2, 15),
    'x-forwarded-for': '192.168.1.100',
    'x-real-ip': '203.0.113.42'
  },
  body: largePayload,
  ip: '192.168.1.100',
  timestamp: Date.now(),
  duration: 0
};

const complexError = new Error('Database connection timeout after 30s');
complexError.stack = `Error: Database connection timeout after 30s
    at Database.connect (/app/db/connection.js:45:12)
    at async Database.query (/app/db/connection.js:89:5)
    at async UserService.findById (/app/services/user.js:23:8)
    at async UserController.getProfile (/app/controllers/user.js:67:15)
    at Layer.handle [as handle_request] (/app/node_modules/express/lib/router/layer.js:95:5)
    at next (/app/node_modules/express/lib/router/route.js:137:13)
    at Route.dispatch (/app/node_modules/express/lib/router/route.js:112:3)
    at Layer.handle [as handle_request] (/app/node_modules/express/lib/router/layer.js:95:5)
    at /app/node_modules/express/lib/router/index.js:281:22
    at Function.process_params (/app/node_modules/express/lib/router/index.js:341:12)`;

const bench = new Bench({ 
  name: 'QuickLog v2 vs Pino - Comprehensive Benchmarks',
  ...BENCHMARK_CONFIG
});

bench
  .add('[QuickLog] Simple string log', () => {
    quickLogger.info('Request processed successfully');
  })
  .add('[Pino] Simple string log', () => {
    pinoLogger.info('Request processed successfully');
  })

  .add('[QuickLog] String with interpolation', () => {
    const userId = 12345;
    quickLogger.info(`User ${userId} logged in successfully`);
  })
  .add('[Pino] String with interpolation', () => {
    const userId = 12345;
    pinoLogger.info(`User ${userId} logged in successfully`);
  })

  .add('[QuickLog] Small object (3 props)', () => {
    quickLogger.info(smallObject, 'User action');
  })
  .add('[Pino] Small object (3 props)', () => {
    pinoLogger.info(smallObject, 'User action');
  })

  .add('[QuickLog] Medium object (~20 props)', () => {
    quickLogger.info({ user: mediumUser }, 'User profile retrieved');
  })
  .add('[Pino] Medium object (~20 props)', () => {
    pinoLogger.info({ user: mediumUser }, 'User profile retrieved');
  })

  .add('[QuickLog] Large nested object (100+ props)', () => {
    quickLogger.info({ data: largePayload }, 'Transaction processed');
  })
  .add('[Pino] Large nested object (100+ props)', () => {
    pinoLogger.info({ data: largePayload }, 'Transaction processed');
  })

  .add('[QuickLog] HTTP request with headers', () => {
    quickLogger.info({ req: httpRequest, duration: 45.67, status: 200 }, 'HTTP request completed');
  })
  .add('[Pino] HTTP request with headers', () => {
    pinoLogger.info({ req: httpRequest, duration: 45.67, status: 200 }, 'HTTP request completed');
  })

  .add('[QuickLog] Simple error', () => {
    quickLogger.error(new Error('Something went wrong'));
  })
  .add('[Pino] Simple error', () => {
    pinoLogger.error(new Error('Something went wrong'));
  })

  .add('[QuickLog] Error with stack trace', () => {
    quickLogger.error(complexError, 'Database operation failed');
  })
  .add('[Pino] Error with stack trace', () => {
    pinoLogger.error(complexError, 'Database operation failed');
  })

  .add('[QuickLog] Error with context', () => {
    quickLogger.error({ 
      error: complexError, 
      userId: 12345, 
      operation: 'getUserProfile',
      query: 'SELECT * FROM users WHERE id = ?',
      params: [12345]
    }, 'Query execution failed');
  })
  .add('[Pino] Error with context', () => {
    pinoLogger.error({ 
      error: complexError, 
      userId: 12345, 
      operation: 'getUserProfile',
      query: 'SELECT * FROM users WHERE id = ?',
      params: [12345]
    }, 'Query execution failed');
  })

  .add('[QuickLog] Single child logger', () => {
    const child = quickLogger.child({ requestId: 'req-123' });
    child.info('Processing request');
  })
  .add('[Pino] Single child logger', () => {
    const child = pinoLogger.child({ requestId: 'req-123' });
    child.info('Processing request');
  })

  .add('[QuickLog] 3-level nested children', () => {
    const l1 = quickLogger.child({ service: 'api' });
    const l2 = l1.child({ module: 'users' });
    const l3 = l2.child({ action: 'update' });
    l3.info('Operation completed');
  })
  .add('[Pino] 3-level nested children', () => {
    const l1 = pinoLogger.child({ service: 'api' });
    const l2 = l1.child({ module: 'users' });
    const l3 = l2.child({ action: 'update' });
    l3.info('Operation completed');
  })

  .add('[QuickLog] 5-level deep nesting', () => {
    const l1 = quickLogger.child({ layer: 'transport' });
    const l2 = l1.child({ service: 'api' });
    const l3 = l2.child({ module: 'users' });
    const l4 = l3.child({ controller: 'profile' });
    const l5 = l4.child({ method: 'update' });
    l5.info({ userId: 789 }, 'Deep nested operation');
  })
  .add('[Pino] 5-level deep nesting', () => {
    const l1 = pinoLogger.child({ layer: 'transport' });
    const l2 = l1.child({ service: 'api' });
    const l3 = l2.child({ module: 'users' });
    const l4 = l3.child({ controller: 'profile' });
    const l5 = l4.child({ method: 'update' });
    l5.info({ userId: 789 }, 'Deep nested operation');
  })

  .add('[QuickLog] Mixed levels (10 logs)', () => {
    for (let i = 0; i < 2; i++) {
      quickLogger.trace({ step: i }, 'Trace message');
      quickLogger.debug({ debug: i }, 'Debug message');
      quickLogger.info({ info: i }, 'Info message');
      quickLogger.warn({ warn: i }, 'Warn message');
      quickLogger.error({ error: i }, 'Error message');
    }
  })
  .add('[Pino] Mixed levels (10 logs)', () => {
    for (let i = 0; i < 2; i++) {
      pinoLogger.trace({ step: i }, 'Trace message');
      pinoLogger.debug({ debug: i }, 'Debug message');
      pinoLogger.info({ info: i }, 'Info message');
      pinoLogger.warn({ warn: i }, 'Warn message');
      pinoLogger.error({ error: i }, 'Error message');
    }
  })

  .add('[QuickLog] Burst: 50 simple logs', () => {
    for (let i = 0; i < 50; i++) {
      quickLogger.info('High frequency log');
    }
  })
  .add('[Pino] Burst: 50 simple logs', () => {
    for (let i = 0; i < 50; i++) {
      pinoLogger.info('High frequency log');
    }
  })

  .add('[QuickLog] Burst: 50 logs with objects', () => {
    for (let i = 0; i < 50; i++) {
      quickLogger.info({ index: i, timestamp: Date.now() }, 'Iteration log');
    }
  })
  .add('[Pino] Burst: 50 logs with objects', () => {
    for (let i = 0; i < 50; i++) {
      pinoLogger.info({ index: i, timestamp: Date.now() }, 'Iteration log');
    }
  })

  .add('[QuickLog] API Request Simulation (10 requests)', () => {
    const apiLogger = quickLogger.child({ service: 'api', version: '2.0' });
    
    for (let i = 0; i < 10; i++) {
      const requestLogger = apiLogger.child({ 
        requestId: `req-${i}`,
        userId: Math.floor(Math.random() * 10000),
        correlationId: `corr-${i}`
      });
      
      // Log request
      requestLogger.info({ 
        method: 'POST',
        path: '/api/users/profile',
        ip: `192.168.1.${i % 255}`,
        userAgent: 'Mozilla/5.0...'
      }, 'Request received');
      
      // Log validation
      requestLogger.debug({ validated: true, fields: ['email', 'name'] }, 'Input validated');
      
      // Log database query
      requestLogger.debug({ 
        query: 'SELECT * FROM users WHERE id = ?',
        params: [12345],
        duration: 5.2
      }, 'Database query executed');
      
      // Log response
      requestLogger.info({ 
        status: 200,
        duration: 23.5,
        bytes: 1024
      }, 'Request completed');
    }
  })
  .add('[Pino] API Request Simulation (10 requests)', () => {
    const apiLogger = pinoLogger.child({ service: 'api', version: '2.0' });
    
    for (let i = 0; i < 10; i++) {
      const requestLogger = apiLogger.child({ 
        requestId: `req-${i}`,
        userId: Math.floor(Math.random() * 10000),
        correlationId: `corr-${i}`
      });
      
      requestLogger.info({ 
        method: 'POST',
        path: '/api/users/profile',
        ip: `192.168.1.${i % 255}`,
        userAgent: 'Mozilla/5.0...'
      }, 'Request received');
      
      requestLogger.debug({ validated: true, fields: ['email', 'name'] }, 'Input validated');
      
      requestLogger.debug({ 
        query: 'SELECT * FROM users WHERE id = ?',
        params: [12345],
        duration: 5.2
      }, 'Database query executed');
      
      requestLogger.info({ 
        status: 200,
        duration: 23.5,
        bytes: 1024
      }, 'Request completed');
    }
  })

  .add('[QuickLog] E-Commerce Transaction Flow', () => {
    const appLogger = quickLogger.child({ app: 'ecommerce', env: 'production' });
    
    for (let i = 0; i < 5; i++) {
      const txnLogger = appLogger.child({ transactionId: `txn-${i}` });
      
      txnLogger.info({ user: mediumUser }, 'User initiated checkout');
      txnLogger.info({ cart: largePayload.transaction.items.slice(0, 5) }, 'Cart validated');
      txnLogger.debug({ provider: 'stripe', amount: 1299.99 }, 'Payment processing');
      txnLogger.info({ 
        status: 'success', 
        transactionId: `txn-${i}`,
        amount: 1299.99
      }, 'Payment completed');
      txnLogger.info({ shipping: largePayload.transaction.shipping }, 'Shipping scheduled');
      txnLogger.info('Transaction completed successfully');
    }
  })
  .add('[Pino] E-Commerce Transaction Flow', () => {
    const appLogger = pinoLogger.child({ app: 'ecommerce', env: 'production' });
    
    for (let i = 0; i < 5; i++) {
      const txnLogger = appLogger.child({ transactionId: `txn-${i}` });
      
      txnLogger.info({ user: mediumUser }, 'User initiated checkout');
      txnLogger.info({ cart: largePayload.transaction.items.slice(0, 5) }, 'Cart validated');
      txnLogger.debug({ provider: 'stripe', amount: 1299.99 }, 'Payment processing');
      txnLogger.info({ 
        status: 'success', 
        transactionId: `txn-${i}`,
        amount: 1299.99
      }, 'Payment completed');
      txnLogger.info({ shipping: largePayload.transaction.shipping }, 'Shipping scheduled');
      txnLogger.info('Transaction completed successfully');
    }
  });

(async () => {
  await bench.run();

  process.stdout.write = originalStdout;
  process.stderr.write = originalStderr;

  console.log('\nRESULTS\n');
  console.table(bench.table());

  console.log('\nPERFORMANCE COMPARISON\n');

  const results = bench.tasks.map(task => ({
    name: task.name || '',
    opsPerSec: task.result?.hz || 0,
    margin: task.result?.rme || 0,
    mean: task.result?.mean || 0,
    samples: task.result?.samples?.length || 0
  }));

  const comparisons: Array<{
    category: string;
    scenario: string;
    quicklog: number;
    pino: number;
    speedup: number;
    quicklogMean: number;
    pinoMean: number;
  }> = [];

  // Group results by pairs
  for (let i = 0; i < results.length; i += 2) {
    if (i + 1 < results.length) {
      const quicklog = results[i];
      const pino = results[i + 1];
      
      const fullName = quicklog.name.replace('[QuickLog] ', '');
      const category = fullName.includes('Simple') || fullName.includes('String') ? 'Basic Logging' :
                      fullName.includes('object') || fullName.includes('HTTP') || fullName.includes('nested object') ? 'Serialization' :
                      fullName.includes('Error') || fullName.includes('error') ? 'Error Handling' :
                      fullName.includes('Child') || fullName.includes('nested') || fullName.includes('nesting') ? 'Child Loggers' :
                      fullName.includes('Mixed') ? 'Mixed Levels' :
                      fullName.includes('Burst') ? 'High-Frequency' :
                      'Production Simulation';
      
      const speedup = ((quicklog.opsPerSec / pino.opsPerSec - 1) * 100);
      
      comparisons.push({
        category,
        scenario: fullName,
        quicklog: quicklog.opsPerSec,
        pino: pino.opsPerSec,
        speedup,
        quicklogMean: quicklog.mean,
        pinoMean: pino.mean
      });
    }
  }

  // Group by category
  const categories = [...new Set(comparisons.map(c => c.category))];
  
  categories.forEach(category => {
    console.log(`\n${category.toUpperCase()}\n`);
    
    const categoryComps = comparisons.filter(c => c.category === category);
    
    categoryComps.forEach(({ scenario, quicklog, pino, speedup, quicklogMean, pinoMean }) => {
      const diff = speedup > 0 ? `+${speedup.toFixed(1)}%` : `${speedup.toFixed(1)}%`;
      
      console.log(`\n  ${scenario}:`);
      console.log(`    QuickLog: ${quicklog.toFixed(0).padStart(12)} ops/sec  (avg: ${(quicklogMean * 1000).toFixed(3)}ms)`);
      console.log(`    Pino:     ${pino.toFixed(0).padStart(12)} ops/sec  (avg: ${(pinoMean * 1000).toFixed(3)}ms)`);
      console.log(`    Result:   ${diff.padStart(8)} faster`);
    });
  });

  console.log('\nSUMMARY\n');
  
  const avgSpeedup = comparisons.reduce((sum, c) => sum + c.speedup, 0) / comparisons.length;
  const quicklogWins = comparisons.filter(c => c.speedup > 0).length;
  const pinoWins = comparisons.filter(c => c.speedup <= 0).length;
  const maxSpeedup = Math.max(...comparisons.map(c => c.speedup));
  const minSpeedup = Math.min(...comparisons.map(c => c.speedup));
  
  const bestScenario = comparisons.find(c => c.speedup === maxSpeedup);
  const worstScenario = comparisons.find(c => c.speedup === minSpeedup);

  console.log(`Total scenarios tested: ${comparisons.length}`);
  console.log(`QuickLog wins: ${quicklogWins} (${((quicklogWins/comparisons.length)*100).toFixed(1)}%)`);
  console.log(`Pino wins:     ${pinoWins} (${((pinoWins/comparisons.length)*100).toFixed(1)}%)`);
  console.log(`\nPerformance metrics:`);
  console.log(`  Average speedup:  ${avgSpeedup > 0 ? '+' : ''}${avgSpeedup.toFixed(1)}%`);
  console.log(`  Best scenario:    ${bestScenario?.scenario}`);
  console.log(`                    +${maxSpeedup.toFixed(1)}% faster`);
  console.log(`  Worst scenario:   ${worstScenario?.scenario}`);
  console.log(`                    ${minSpeedup > 0 ? '+' : ''}${minSpeedup.toFixed(1)}%`);

  // Category breakdown
  console.log(`\n📊 Performance by Category:`);
  categories.forEach(category => {
    const catComps = comparisons.filter(c => c.category === category);
    const catAvg = catComps.reduce((sum, c) => sum + c.speedup, 0) / catComps.length;
    const catWins = catComps.filter(c => c.speedup > 0).length;
    console.log(`  ${category.padEnd(25)} ${catAvg > 0 ? '+' : ''}${catAvg.toFixed(1).padStart(6)}%  (${catWins}/${catComps.length} wins)`);
  });

  if (avgSpeedup > 0) {
    console.log(`\nQuickLog v2 is ${avgSpeedup.toFixed(1)}% faster than Pino on average!`);
  } else {
    console.log(`\nPino is ${Math.abs(avgSpeedup).toFixed(1)}% faster than QuickLog on average.`);
  }

  console.log('\nBenchmark complete!\n');
})();
