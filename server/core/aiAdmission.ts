import type express from 'express';

type Env = Record<string, string | undefined>;
type Release = () => void;

export interface AiAdmissionConfig {
  /** Maximum expensive AI HTTP requests executing or waiting on providers in one server instance. */
  maxConcurrent: number;
  /** FIFO waiters per server instance. Kept bounded so a burst cannot create an unbounded queue. */
  maxQueued: number;
  /** Maximum time a request waits for an admission slot. */
  queueWaitMs: number;
  /** Retry-After sent when the bounded queue is full or expires. */
  retryAfterMs: number;
  /** Only small JSON requests may wait in the queue; large image/audio uploads are rejected promptly. */
  maxQueueBodyBytes: number;
}

const number = (raw: string | undefined, fallback: number, min: number, max: number) => {
  const value = Number(raw);
  return Number.isFinite(value) && raw?.trim() ? Math.min(max, Math.max(min, value)) : fallback;
};

/** Instance-local admission settings. Provider quotas and host limits remain separate constraints. */
export function aiAdmissionConfig(env: Env = process.env): AiAdmissionConfig {
  const providerDefault = number(env.SHAM_PROVIDER_MAX_CONCURRENT, 300, 1, 900);
  return {
    maxConcurrent: number(env.SHAM_AI_MAX_CONCURRENT, providerDefault, 1, 900),
    maxQueued: number(env.SHAM_AI_MAX_QUEUE, 500, 0, 10_000),
    queueWaitMs: number(env.SHAM_AI_QUEUE_WAIT_SECONDS, 8, 0, 50) * 1000,
    retryAfterMs: number(env.SHAM_AI_BUSY_RETRY_SECONDS, 5, 1, 60) * 1000,
    maxQueueBodyBytes: number(env.SHAM_AI_QUEUE_MAX_BODY_BYTES, 64 * 1024, 0, 8 * 1024 * 1024),
  };
}

export class AiAdmissionBusyError extends Error {
  constructor(public retryAfterMs: number, public reason: 'queue_full' | 'wait_timeout' = 'queue_full') {
    super('AI capacity is temporarily full');
    this.name = 'AiAdmissionBusyError';
  }
}

interface Waiter {
  resolve: (release: Release) => void;
  reject: (error: unknown) => void;
  signal?: AbortSignal;
  timer: ReturnType<typeof setTimeout>;
  onAbort?: () => void;
}

/**
 * A small FIFO semaphore for one Node/Vercel function instance. It caps both active requests and queued
 * waiters; it is intentionally not represented as a cross-instance or provider-global quota.
 */
export class AiAdmissionGate {
  private activeCount = 0;
  private queue = new Map<number, Waiter>();
  private nextTicket = 0;
  private rejectedCount = 0;
  private peakActive = 0;
  private peakQueued = 0;

  constructor(readonly config: AiAdmissionConfig) {}

  get active() { return this.activeCount; }
  get waiting() { return this.queue.size; }

  async acquire(signal?: AbortSignal, mayQueue = true): Promise<Release> {
    if (signal?.aborted) throw signal.reason ?? new Error('Request aborted');
    if (this.activeCount < this.config.maxConcurrent && this.queue.size === 0) {
      this.activeCount++;
      this.peakActive = Math.max(this.peakActive, this.activeCount);
      return this.releaseHandle();
    }
    if (!mayQueue || this.config.maxQueued === 0 || this.queue.size >= this.config.maxQueued || this.config.queueWaitMs === 0) {
      this.rejectedCount++;
      throw new AiAdmissionBusyError(this.config.retryAfterMs);
    }

    const ticket = this.nextTicket++;
    return new Promise<Release>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.rejectWaiter(ticket, new AiAdmissionBusyError(this.config.retryAfterMs, 'wait_timeout'));
      }, this.config.queueWaitMs);
      const waiter: Waiter = { resolve, reject, signal, timer };
      waiter.onAbort = () => this.rejectWaiter(ticket, signal?.reason ?? new Error('Request aborted'));
      this.queue.set(ticket, waiter);
      this.peakQueued = Math.max(this.peakQueued, this.queue.size);
      signal?.addEventListener('abort', waiter.onAbort, { once: true });
      // Close the small race between the initial aborted check and listener registration.
      if (signal?.aborted) waiter.onAbort();
    });
  }

  private forget(waiter: Waiter) {
    clearTimeout(waiter.timer);
    if (waiter.signal && waiter.onAbort) waiter.signal.removeEventListener('abort', waiter.onAbort);
  }

  private rejectWaiter(ticket: number, error: unknown) {
    const waiter = this.queue.get(ticket);
    if (!waiter) return;
    this.queue.delete(ticket);
    this.forget(waiter);
    if (error instanceof AiAdmissionBusyError) this.rejectedCount++;
    waiter.reject(error);
    this.dispatch();
  }

  private dispatch() {
    while (this.activeCount < this.config.maxConcurrent && this.queue.size > 0) {
      const first = this.queue.entries().next().value as [number, Waiter] | undefined;
      if (!first) return;
      const [ticket, waiter] = first;
      this.queue.delete(ticket);
      this.forget(waiter);
      if (waiter.signal?.aborted) {
        waiter.reject(waiter.signal.reason ?? new Error('Request aborted'));
        continue;
      }
      this.activeCount++;
      this.peakActive = Math.max(this.peakActive, this.activeCount);
      waiter.resolve(this.releaseHandle());
    }
  }

  private releaseHandle(): Release {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeCount = Math.max(0, this.activeCount - 1);
      this.dispatch();
    };
  }

  /** Safe, explicitly per-instance gauges for health checks and synthetic load tests. */
  snapshot() {
    return {
      scope: 'instance' as const,
      active: this.activeCount,
      queued: this.queue.size,
      maxConcurrent: this.config.maxConcurrent,
      maxQueued: this.config.maxQueued,
      rejected: this.rejectedCount,
      peakActive: this.peakActive,
      peakQueued: this.peakQueued,
    };
  }
}

const AI_POST_PATHS = new Set([
  '/api/chat', '/api/chat/stream',
  '/api/agent/chat', '/api/assistant/chat', '/api/assistant/chat/stream',
  '/api/specialists/consult', '/api/shaheen/agent',
  '/api/workspace/ask', '/api/workspace/ask/stream', '/api/workspace/search', '/api/workspace/read',
  '/api/workspace/image', '/api/workspace/read-image', '/api/workspace/video/start',
  '/api/news/explain', '/api/news/refresh', '/api/store/advise',
  '/api/voice/speak',
  '/api/ai/harmony', '/api/ai/designer-optimize', '/api/ai/transcribe', '/api/ai/music', '/api/ai/tts', '/api/ai/cosmetic-advise',
  '/api/maps/grounding',
]);

export function isAiAdmissionRequest(method: string, path: string): boolean {
  return method.toUpperCase() === 'POST' && AI_POST_PATHS.has(path.replace(/\/+$/, '') || '/');
}

/**
 * Apply the guard before JSON body parsing: waiters hold only the request/socket, not parsed multi-megabyte
 * image or audio payloads. Large or chunked uploads do not wait; they receive a quick, retryable 503.
 */
export function createAiAdmissionMiddleware(gate: AiAdmissionGate, maxQueueBodyBytes = gate.config.maxQueueBodyBytes): express.RequestHandler {
  return (req, res, next) => {
    if (!isAiAdmissionRequest(req.method, req.path)) { next(); return; }

    const rawLength = req.headers['content-length'];
    const contentLength = typeof rawLength === 'string' ? Number(rawLength) : NaN;
    const contentType = (req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase();
    const isJson = contentType === 'application/json' || contentType.endsWith('+json');
    const mayQueue = isJson && Number.isSafeInteger(contentLength) && contentLength >= 0 && contentLength <= maxQueueBodyBytes;
    const controller = new AbortController();
    const abortIfClosed = () => {
      if (!res.writableFinished) controller.abort(new Error('Client disconnected'));
    };
    res.once('close', abortIfClosed);

    void gate.acquire(controller.signal, mayQueue).then((release) => {
      res.off('close', abortIfClosed);
      if (res.destroyed || res.writableEnded) { release(); return; }
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        res.off('finish', finish);
        res.off('close', finish);
        release();
      };
      res.once('finish', finish);
      res.once('close', finish);
      try { next(); }
      catch (error) { finish(); next(error); }
    }).catch((error: unknown) => {
      res.off('close', abortIfClosed);
      if (res.destroyed || res.writableEnded) return;
      if (error instanceof AiAdmissionBusyError) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil(error.retryAfterMs / 1000))));
        // Shaheen's chat client already understands this code and automatically retries with jitter.
        const code = req.path === '/api/chat' || req.path === '/api/agent/chat' ? 'SHAHEEN_BUSY' : 'AI_CAPACITY_BUSY';
        res.status(503).json({ code, error: 'AI tools are busy right now; please retry shortly.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', '5');
      res.status(503).json({ code: 'AI_CAPACITY_UNAVAILABLE', error: 'AI capacity is temporarily unavailable.' });
    });
  };
}
