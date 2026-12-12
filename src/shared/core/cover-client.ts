import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { app } from 'electron';

type CoverResponse = {
  reqId: number;
  filePath: string | null;
};

const resolveWorkerPath = () => {
  if (app.isPackaged) {
    return path.join(
      process.resourcesPath,
      'app.asar.unpacked',
      'out',
      'main',
      'workers',
      'covers.js',
    );
  }
  const nested = path.join(__dirname, 'workers', 'covers.js');
  return fs.existsSync(nested) ? nested : path.join(__dirname, 'covers.js');
};

class CoverWorkerClient {
  private worker: Worker | null = null;
  private nextReqId = 1;
  private pending = new Map<number, (filePath: string | null) => void>();
  private inFlight = new Map<string, Promise<string | null>>();
  private bookPathCache = new Map<number, string>();

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = new Worker(resolveWorkerPath());

    worker.on('message', (msg: CoverResponse) => {
      const done = this.pending.get(msg.reqId);
      if (!done) return;
      this.pending.delete(msg.reqId);
      done(msg.filePath ?? null);
    });

    const resetWorker = () => {
      if (this.worker === worker) {
        this.worker = null;
      }
      for (const [, done] of this.pending) {
        done(null);
      }
      this.pending.clear();
    };

    worker.on('error', (err) => {
      console.warn('cover worker error:', err);
      resetWorker();
    });

    worker.on('exit', () => {
      resetWorker();
    });

    this.worker = worker;
    return worker;
  }

  getCachedBookPath(bookId: number): string | null {
    return this.bookPathCache.get(bookId) ?? null;
  }

  invalidateBookPath(bookId: number): void {
    this.bookPathCache.delete(bookId);
  }

  resolve(kind: 'book' | 'key', value: string): Promise<string | null> {
    if (kind === 'book') {
      const bookId = Number(value);
      const cached = this.bookPathCache.get(bookId);
      if (cached) return Promise.resolve(cached);
    }

    const dedupeKey = `${kind}:${value}`;
    const existing = this.inFlight.get(dedupeKey);
    if (existing) return existing;

    const promise = new Promise<string | null>((resolve) => {
      const reqId = this.nextReqId++;
      this.pending.set(reqId, (filePath) => {
        if (filePath && kind === 'book') {
          this.bookPathCache.set(Number(value), filePath);
        }
        resolve(filePath);
      });
      this.ensureWorker().postMessage({ reqId, kind, value });
    }).finally(() => {
      this.inFlight.delete(dedupeKey);
    });

    this.inFlight.set(dedupeKey, promise);
    return promise;
  }

  terminate() {
    if (!this.worker) return;
    void this.worker.terminate();
    this.worker = null;
    for (const [, done] of this.pending) {
      done(null);
    }
    this.pending.clear();
  }
}

export const coverClient = new CoverWorkerClient();
