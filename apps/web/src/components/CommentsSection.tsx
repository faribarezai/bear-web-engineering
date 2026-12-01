import React, { useEffect, useState } from 'react';
import type { CommentItem } from '../ts/models.ts';
import { loadComments, postComment, removeComment } from '../ts/bearService.ts';

interface CommentsSectionProps {
  bearId: string;
}

interface CurrentUser {
  id: string;
  email: string;
  role: 'user' | 'moderator';
}

interface CommentCreatedEventData {
  comment: CommentItem;
}

interface CommentDeletedEventData {
  commentId: string;
  bearId: string;
}

interface CommentsSyncEventData {
  comments: CommentItem[];
}

export const CommentsSection: React.FC<CommentsSectionProps> = ({ bearId }) => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<
    'connecting' | 'live' | 'reconnecting'
  >('connecting');

  const [authorName, setAuthorName] = useState<string>('');
  const [commentText, setCommentText] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchCurrentUser = async (): Promise<void> => {
      try {
        const res = await fetch('/api/auth/me', {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          if (res.ok) {
            const data = (await res.json()) as CurrentUser;
            setUser(data);
          } else {
            setUser(null);
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          setUser(null);
        }
      }
    };

    void fetchCurrentUser();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchComments = async (): Promise<void> => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const items = await loadComments(bearId, controller.signal);
        if (!controller.signal.aborted) {
          setComments(items);
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load comments.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void fetchComments();

    return () => {
      controller.abort();
    };
  }, [bearId]);

  useEffect(() => {
    const streamUrl = `/api/bears/${encodeURIComponent(bearId)}/comments/stream`;
    const eventSource = new EventSource(streamUrl, { withCredentials: true });
    setStreamStatus('connecting');

    eventSource.onopen = (): void => {
      setStreamStatus('live');
    };

    eventSource.onerror = (): void => {
      setStreamStatus('reconnecting');
    };

    const handleCreated = (event: MessageEvent<string>): void => {
      try {
        const payload = JSON.parse(event.data) as CommentCreatedEventData;
        setComments((prev) => {
          if (prev.some((existing) => existing.id === payload.comment.id)) {
            return prev;
          }
          return [...prev, payload.comment];
        });
      } catch {
        // Ignore malformed SSE frame
      }
    };

    const handleDeleted = (event: MessageEvent<string>): void => {
      try {
        const payload = JSON.parse(event.data) as CommentDeletedEventData;
        setComments((prev) =>
          prev.filter((item) => item.id !== payload.commentId)
        );
      } catch {
        // Ignore malformed SSE frame
      }
    };

    const handleSync = (event: MessageEvent<string>): void => {
      try {
        const payload = JSON.parse(event.data) as CommentsSyncEventData;
        setComments(payload.comments);
      } catch {
        // Ignore malformed SSE frame
      }
    };

    eventSource.addEventListener('comment.created', handleCreated);
    eventSource.addEventListener('comment.deleted', handleDeleted);
    eventSource.addEventListener('comments.sync', handleSync);

    return () => {
      eventSource.removeEventListener('comment.created', handleCreated);
      eventSource.removeEventListener('comment.deleted', handleDeleted);
      eventSource.removeEventListener('comments.sync', handleSync);
      eventSource.close();
    };
  }, [bearId]);

  const commentCount = comments.length;

  const canDelete = (item: CommentItem): boolean => {
    if (user === null) return false;
    if (user.role === 'moderator') return true;
    return item.authorId !== null && item.authorId === user.id;
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();

    if (user === null) {
      setFormError('Please log in to post a comment.');
      return;
    }

    if (authorName.trim().length === 0 || commentText.trim().length === 0) {
      setFormError('Please fill out both name and comment fields!');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const created = await postComment(bearId, authorName, commentText);
      setComments((prev) => {
        if (prev.some((existing) => existing.id === created.id)) {
          return prev;
        }
        return [...prev, created];
      });
      setAuthorName('');
      setCommentText('');
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to submit comment.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string): Promise<void> => {
    try {
      await removeComment(commentId);
      setComments((prev) => prev.filter((item) => item.id !== commentId));
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to delete comment.'
      );
    }
  };

  return (
    <section className="comments">
      <button
        type="button"
        className="show-hide"
        onClick={() => {
          setIsVisible((prev) => !prev);
        }}
      >
        {isVisible
          ? 'Hide comments'
          : `Show comments (${commentCount.toString()})`}
      </button>

      {isVisible && (
        <div className="comment-wrapper">
          <h2>
            Add comment{' '}
            <small style={{ fontSize: '0.8rem', fontWeight: 'normal' }}>
              ({streamStatus})
            </small>
          </h2>

          {user === null ? (
            <p>Please log in to post a comment.</p>
          ) : (
            <form
              className="comment-form"
              onSubmit={(e) => {
                void handleSubmit(e);
              }}
            >
              <div className="flex-pair">
                <label htmlFor="name">Your name:</label>
                <input
                  type="text"
                  id="name"
                  value={authorName}
                  maxLength={80}
                  onChange={(e) => {
                    setAuthorName(e.target.value);
                  }}
                  placeholder="Enter your name"
                  disabled={isSubmitting}
                />
              </div>

              <div className="flex-pair">
                <label htmlFor="comment">Your comment:</label>
                <textarea
                  id="comment"
                  value={commentText}
                  maxLength={1000}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                  }}
                  placeholder="Enter your comment"
                  disabled={isSubmitting}
                />
              </div>

              {formError !== null && <p className="form-error">{formError}</p>}

              <div>
                <input
                  type="submit"
                  value={isSubmitting ? 'Submitting...' : 'Submit comment'}
                  disabled={isSubmitting}
                />
              </div>
            </form>
          )}

          <h2>Comments</h2>

          {isLoading && <p>Loading comments...</p>}
          {loadError !== null && <p className="form-error">{loadError}</p>}

          {!isLoading && loadError === null && comments.length === 0 && (
            <p>No comments yet. Be the first to comment!</p>
          )}

          <ul className="comment-container">
            {comments.map((item) => (
              <li key={item.id}>
                <p>
                  <strong>{item.author}</strong>
                </p>
                <p>{item.text}</p>
                {canDelete(item) && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleDelete(item.id);
                    }}
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
