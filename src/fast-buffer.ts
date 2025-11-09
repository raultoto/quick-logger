/**
 * Ultra-fast write buffer (Pino/SonicBoom inspired)
 * Buffers writes and flushes asynchronously for maximum throughput
 */

const DEFAULT_BUFFER_SIZE = 16 * 1024; // 16KB buffer (smaller for faster flushes)
const FLUSH_INTERVAL = 10; // Flush every 10ms if not full (more responsive)

export class FastBuffer {
  private buffer: string[] = [];
  private bufferSize = 0;
  private flushTimer: NodeJS.Timeout | null = null;
  private stream: NodeJS.WritableStream;
  private maxBufferSize: number;
  
  constructor(stream: NodeJS.WritableStream, maxBufferSize = DEFAULT_BUFFER_SIZE) {
    this.stream = stream;
    this.maxBufferSize = maxBufferSize;
  }
  
  /**
   * Write string to buffer
   * OPTIMIZATION: Accumulate in array, flush when buffer is full
   */
  write(str: string): void {
    this.buffer.push(str);
    this.bufferSize += str.length;
    
    // OPTIMIZATION: Flush when buffer reaches threshold
    if (this.bufferSize >= this.maxBufferSize) {
      this.flush();
    } else if (!this.flushTimer) {
      // OPTIMIZATION: Schedule flush with setImmediate for next tick
      // This gives better responsiveness while still batching
      this.flushTimer = setTimeout(() => this.flush(), FLUSH_INTERVAL);
    }
  }
  
  /**
   * Flush buffer to stream
   * OPTIMIZATION: Single write() call with joined string
   */
  flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    
    if (this.buffer.length === 0) return;
    
    // OPTIMIZATION: Join all strings and write once
    const data = this.buffer.join('');
    this.buffer = [];
    this.bufferSize = 0;
    
    this.stream.write(data);
  }
  
  /**
   * Flush synchronously (for fatal errors, process exit)
   */
  flushSync(): void {
    this.flush();
  }
}

// Global buffers for stdout/stderr
export const stdoutBuffer = new FastBuffer(process.stdout);
export const stderrBuffer = new FastBuffer(process.stderr);

// Flush on process exit
process.on('exit', () => {
  stdoutBuffer.flushSync();
  stderrBuffer.flushSync();
});

process.on('SIGINT', () => {
  stdoutBuffer.flushSync();
  stderrBuffer.flushSync();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stdoutBuffer.flushSync();
  stderrBuffer.flushSync();
  process.exit(0);
});

