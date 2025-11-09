import { Bench } from 'tinybench';
import pino from 'pino';
import { createLogger } from '../src/logger-v2';

const BENCHMARK_CONFIG = {
  time: 500,
  warmupIterations: 3,
  warmupTime: 100,
  iterations: 5
};

const pinoLogger = pino({ level: 'info' });
const quickLogger = createLogger({ level: 'info', colored: false });
const quickLoggerColored = createLogger({ level: 'info', colored: true });

const sampleUser = {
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
      zip: '94105'
    }
  },
  preferences: {
    theme: 'dark',
    notifications: true,
    language: 'en-US'
  }
};

const httpRequest = {
  method: 'POST',
  url: '/api/users/profile',
  headers: {
    'content-type': 'application/json',
    'authorization': 'Bearer token...',
    'user-agent': 'Mozilla/5.0...'
  },
  body: { action: 'update' }
};

const bench = new Bench({ 
  name: 'QuickLog v2 vs Pino - Real Stdout I/O',
  ...BENCHMARK_CONFIG
});

bench
  .add('[QuickLog JSON] Simple log', () => {
    quickLogger.info('Request processed successfully');
  })
  .add('[QuickLog Colored] Simple log', () => {
    quickLoggerColored.info('Request processed successfully');
  })
  .add('[Pino] Simple log', () => {
    pinoLogger.info('Request processed successfully');
  })

  .add('[QuickLog JSON] Log with object', () => {
    quickLogger.info({ userId: 123, action: 'login' }, 'User logged in');
  })
  .add('[QuickLog Colored] Log with object', () => {
    quickLoggerColored.info({ userId: 123, action: 'login' }, 'User logged in');
  })
  .add('[Pino] Log with object', () => {
    pinoLogger.info({ userId: 123, action: 'login' }, 'User logged in');
  })

  .add('[QuickLog JSON] Complex object', () => {
    quickLogger.info({ user: sampleUser }, 'User profile');
  })
  .add('[QuickLog Colored] Complex object', () => {
    quickLoggerColored.info({ user: sampleUser }, 'User profile');
  })
  .add('[Pino] Complex object', () => {
    pinoLogger.info({ user: sampleUser }, 'User profile');
  })

  .add('[QuickLog JSON] HTTP request', () => {
    quickLogger.info({ req: httpRequest, duration: 45, status: 200 }, 'Request done');
  })
  .add('[QuickLog Colored] HTTP request', () => {
    quickLoggerColored.info({ req: httpRequest, duration: 45, status: 200 }, 'Request done');
  })
  .add('[Pino] HTTP request', () => {
    pinoLogger.info({ req: httpRequest, duration: 45, status: 200 }, 'Request done');
  })

  .add('[QuickLog JSON] Child logger', () => {
    const child = quickLogger.child({ requestId: 'req-123' });
    child.info('Processing');
  })
  .add('[QuickLog Colored] Child logger', () => {
    const child = quickLoggerColored.child({ requestId: 'req-123' });
    child.info('Processing');
  })
  .add('[Pino] Child logger', () => {
    const child = pinoLogger.child({ requestId: 'req-123' });
    child.info('Processing');
  })

  .add('[QuickLog JSON] Nested children (3 levels)', () => {
    const l1 = quickLogger.child({ service: 'api' });
    const l2 = l1.child({ module: 'users' });
    const l3 = l2.child({ action: 'update' });
    l3.info('Done');
  })
  .add('[QuickLog Colored] Nested children (3 levels)', () => {
    const l1 = quickLoggerColored.child({ service: 'api' });
    const l2 = l1.child({ module: 'users' });
    const l3 = l2.child({ action: 'update' });
    l3.info('Done');
  })
  .add('[Pino] Nested children (3 levels)', () => {
    const l1 = pinoLogger.child({ service: 'api' });
    const l2 = l1.child({ module: 'users' });
    const l3 = l2.child({ action: 'update' });
    l3.info('Done');
  })

  .add('[QuickLog JSON] Burst: 20 logs', () => {
    for (let i = 0; i < 20; i++) {
      quickLogger.info({ index: i }, `Log ${i}`);
    }
  })
  .add('[QuickLog Colored] Burst: 20 logs', () => {
    for (let i = 0; i < 20; i++) {
      quickLoggerColored.info({ index: i }, `Log ${i}`);
    }
  })
  .add('[Pino] Burst: 20 logs', () => {
    for (let i = 0; i < 20; i++) {
      pinoLogger.info({ index: i }, `Log ${i}`);
    }
  })

  .add('[QuickLog JSON] API simulation (5 requests)', () => {
    const apiLogger = quickLogger.child({ service: 'api' });
    for (let i = 0; i < 5; i++) {
      const reqLogger = apiLogger.child({ requestId: `req-${i}` });
      reqLogger.info({ method: 'POST', path: '/api/data' }, 'Request received');
      reqLogger.info({ status: 200, duration: 23 }, 'Request completed');
    }
  })
  .add('[QuickLog Colored] API simulation (5 requests)', () => {
    const apiLogger = quickLoggerColored.child({ service: 'api' });
    for (let i = 0; i < 5; i++) {
      const reqLogger = apiLogger.child({ requestId: `req-${i}` });
      reqLogger.info({ method: 'POST', path: '/api/data' }, 'Request received');
      reqLogger.info({ status: 200, duration: 23 }, 'Request completed');
    }
  })
  .add('[Pino] API simulation (5 requests)', () => {
    const apiLogger = pinoLogger.child({ service: 'api' });
    for (let i = 0; i < 5; i++) {
      const reqLogger = apiLogger.child({ requestId: `req-${i}` });
      reqLogger.info({ method: 'POST', path: '/api/data' }, 'Request received');
      reqLogger.info({ status: 200, duration: 23 }, 'Request completed');
    }
  });

(async () => {
  console.log('\nQuickLog v2 vs Pino - Real Stdout I/O\n');
  console.log('WARNING: This will write logs to stdout!');
  console.log(`Estimated time: ~${Math.ceil((bench.tasks.length * BENCHMARK_CONFIG.time) / 1000)}s\n`);
  
  await bench.run();

  console.log('\nRESULTS\n');
  console.table(bench.table());

  console.log('\nPERFORMANCE COMPARISON\n');

  const results = bench.tasks.map(task => ({
    name: task.name || '',
    opsPerSec: task.result?.hz || 0,
    mean: task.result?.mean || 0
  }));

  // Group by scenario (every 3 tasks)
  const comparisons: Array<{
    scenario: string;
    quicklogJSON: number;
    quicklogColored: number;
    pino: number;
    speedupJSON: number;
    speedupColored: number;
  }> = [];

  for (let i = 0; i < results.length; i += 3) {
    if (i + 2 < results.length) {
      const quickJSON = results[i];
      const quickColored = results[i + 1];
      const pino = results[i + 2];
      
      const scenario = quickJSON.name.replace('[QuickLog JSON] ', '');
      
      comparisons.push({
        scenario,
        quicklogJSON: quickJSON.opsPerSec,
        quicklogColored: quickColored.opsPerSec,
        pino: pino.opsPerSec,
        speedupJSON: ((quickJSON.opsPerSec / pino.opsPerSec - 1) * 100),
        speedupColored: ((quickColored.opsPerSec / pino.opsPerSec - 1) * 100)
      });
    }
  }

  comparisons.forEach(({ scenario, quicklogJSON, quicklogColored, pino, speedupJSON, speedupColored }) => {
    console.log(`${scenario}:`);
    console.log(`  QuickLog JSON:     ${quicklogJSON.toFixed(0).padStart(10)} ops/sec  ${speedupJSON > 0 ? '+' : ''}${speedupJSON.toFixed(1)}%`);
    console.log(`  QuickLog Colored:  ${quicklogColored.toFixed(0).padStart(10)} ops/sec  ${speedupColored > 0 ? '+' : ''}${speedupColored.toFixed(1)}%`);
    console.log(`  Pino:              ${pino.toFixed(0).padStart(10)} ops/sec`);
    console.log('');
  });

  console.log('\nSUMMARY\n');
  
  const avgSpeedupJSON = comparisons.reduce((sum, c) => sum + c.speedupJSON, 0) / comparisons.length;
  const avgSpeedupColored = comparisons.reduce((sum, c) => sum + c.speedupColored, 0) / comparisons.length;
  
  const jsonWins = comparisons.filter(c => c.speedupJSON > 0).length;
  const coloredWins = comparisons.filter(c => c.speedupColored > 0).length;
  
  const bestJSON = Math.max(...comparisons.map(c => c.speedupJSON));
  const bestColored = Math.max(...comparisons.map(c => c.speedupColored));
  
  console.log(`Total scenarios tested: ${comparisons.length}`);
  console.log('');
  console.log('QuickLog JSON Mode:');
  console.log(`  Wins: ${jsonWins}/${comparisons.length} (${((jsonWins/comparisons.length)*100).toFixed(1)}%)`);
  console.log(`  Average speedup: ${avgSpeedupJSON > 0 ? '+' : ''}${avgSpeedupJSON.toFixed(1)}%`);
  console.log(`  Best case: +${bestJSON.toFixed(1)}%`);
  console.log('');
  console.log('QuickLog Colored Mode:');
  console.log(`  Wins: ${coloredWins}/${comparisons.length} (${((coloredWins/comparisons.length)*100).toFixed(1)}%)`);
  console.log(`  Average speedup: ${avgSpeedupColored > 0 ? '+' : ''}${avgSpeedupColored.toFixed(1)}%`);
  console.log(`  Best case: +${bestColored.toFixed(1)}%`);
  console.log('');
  
  if (avgSpeedupColored < avgSpeedupJSON) {
    console.log(`Color overhead: ~${Math.abs(avgSpeedupJSON - avgSpeedupColored).toFixed(1)}% slower than JSON mode`);
  }
  
  if (avgSpeedupJSON > 0) {
    console.log(`\nQuickLog (JSON) is ${avgSpeedupJSON.toFixed(1)}% faster than Pino!`);
  }
  if (avgSpeedupColored > 0) {
    console.log(`QuickLog (Colored) is ${avgSpeedupColored.toFixed(1)}% faster than Pino!`);
  }
  
  console.log('\nBenchmark complete!\n');
})();

