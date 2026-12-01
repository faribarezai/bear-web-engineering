import type { Comment } from './schema.js';

export type CommentStreamEventType = 'comment.created' | 'comment.deleted';

export interface CommentCreatedPayload {
  comment: Comment;
}

export interface CommentDeletedPayload {
  commentId: string;
  bearId: string;
}

export type CommentStreamEvent =
  | {
      id: number;
      bearId: string;
      type: 'comment.created';
      data: CommentCreatedPayload;
    }
  | {
      id: number;
      bearId: string;
      type: 'comment.deleted';
      data: CommentDeletedPayload;
    };

export type CommentSubscriber = (event: CommentStreamEvent) => void;

export interface ReplayResult {
  events: CommentStreamEvent[];
  needsFullSync: boolean;
  latestEventId: number;
}

const MAX_HISTORY_SIZE = 250;

export class CommentEventBus {
  private nextEventId = 1;
  private readonly history: CommentStreamEvent[] = [];
  private readonly subscribers = new Map<string, Set<CommentSubscriber>>();

  getLatestEventId(): number {
    return this.nextEventId - 1;
  }

  publishCreated(bearId: string, comment: Comment): CommentStreamEvent {
    const event: CommentStreamEvent = {
      id: this.nextEventId++,
      bearId,
      type: 'comment.created',
      data: { comment },
    };
    this.appendAndNotify(event);
    return event;
  }

  publishDeleted(bearId: string, commentId: string): CommentStreamEvent {
    const event: CommentStreamEvent = {
      id: this.nextEventId++,
      bearId,
      type: 'comment.deleted',
      data: { commentId, bearId },
    };
    this.appendAndNotify(event);
    return event;
  }

  subscribe(bearId: string, listener: CommentSubscriber): () => void {
    let set = this.subscribers.get(bearId);
    if (set === undefined) {
      set = new Set<CommentSubscriber>();
      this.subscribers.set(bearId, set);
    }
    set.add(listener);

    return () => {
      const current = this.subscribers.get(bearId);
      if (current === undefined) return;
      current.delete(listener);
      if (current.size === 0) {
        this.subscribers.delete(bearId);
      }
    };
  }

  /**
   * Returns missed events after lastEventId for a given bear.
   * If lastEventId is ahead of current counter (e.g. after an API restart)
   * or older than the retained ring buffer, signals needsFullSync = true.
   */
  getReplay(bearId: string, lastEventId: number): ReplayResult {
    const latestEventId = this.getLatestEventId();

    // Server restarted (in-memory counter reset below client's Last-Event-ID)
    if (lastEventId > latestEventId) {
      return { events: [], needsFullSync: true, latestEventId };
    }

    const oldestRetained = this.history[0]?.id;
    if (oldestRetained !== undefined && lastEventId < oldestRetained - 1) {
      return { events: [], needsFullSync: true, latestEventId };
    }

    // If history is empty (fresh start) and client had a prior Last-Event-ID
    if (this.history.length === 0 && lastEventId > 0) {
      return { events: [], needsFullSync: true, latestEventId };
    }

    const missed = this.history.filter(
      (ev) => ev.bearId === bearId && ev.id > lastEventId
    );

    return {
      events: missed,
      needsFullSync: false,
      latestEventId,
    };
  }

  private appendAndNotify(event: CommentStreamEvent): void {
    this.history.push(event);
    if (this.history.length > MAX_HISTORY_SIZE) {
      this.history.shift();
    }

    const listeners = this.subscribers.get(event.bearId);
    if (listeners === undefined) return;

    for (const listener of listeners) {
      listener(event);
    }
  }
}
