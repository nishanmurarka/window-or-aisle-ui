import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, Icon } from "@/components";
import { ApiError } from "@/lib/api-error";
import { listBlockedUsers, reportConversation, sendIntroduction, unblockUser } from "./api";
import {
  INTRO_MAX_CODE_POINTS,
  REPORT_DESCRIPTION_MAX_CODE_POINTS,
  countCodePoints,
  describeChatError,
  isPermanentChatError,
  validateChatText,
  type ChatConversation,
  type ChatMessage,
  type ChatReportReason,
} from "./types";

function ChatModalShell({
  open,
  title,
  description,
  busy = false,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!busy) {
          event.preventDefault();
          onClose();
        }
        return;
      }
      if (event.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const focusable = Array.from(
          root.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) {
          event.preventDefault();
          root.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (event.shiftKey) {
          if (!active || active === first || active === root || !root.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !root.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (lastFocusRef.current?.isConnected) {
        lastFocusRef.current.focus();
      }
    };
  }, [busy, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="modal-dialog chat-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className="modal-header">
          <div>
            <h2 id={titleId} className="modal-title">
              {title}
            </h2>
            {description && (
              <p id={descId} className="modal-subtitle">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function IntroDialog({
  open,
  flightId,
  flightNumber,
  recipientUserId,
  recipientLabel,
  onClose,
  onSent,
  onOpenExisting,
}: {
  open: boolean;
  flightId: string;
  flightNumber: string;
  recipientUserId: string;
  recipientLabel: string;
  onClose: () => void;
  onSent: (conversation: ChatConversation, message: ChatMessage) => void;
  onOpenExisting: (conversationId: string) => void;
}) {
  const textareaId = useId();
  const [text, setText] = useState("");
  const [clientMessageId, setClientMessageId] = useState<string>(() => crypto.randomUUID());
  const [submittedText, setSubmittedText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [existingId, setExistingId] = useState<string | undefined>(undefined);
  const [retryDisabledUntil, setRetryDisabledUntil] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    setText("");
    setClientMessageId(crypto.randomUUID());
    setSubmittedText(null);
    setSubmitting(false);
    setError(null);
    setErrorCode(undefined);
    setExistingId(undefined);
    setRetryDisabledUntil(0);
  }, [flightId, open, recipientUserId]);

  const codePoints = countCodePoints(text);
  const isOverLimit = codePoints > INTRO_MAX_CODE_POINTS;

  function handleChange(next: string) {
    setText(next);
    // Do not reuse a clientMessageId when the user edits text after an attempt.
    if (submittedText !== null && next !== submittedText) {
      setClientMessageId(crypto.randomUUID());
      setSubmittedText(null);
    }
    setError(null);
    setErrorCode(undefined);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || Date.now() < retryDisabledUntil) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError("You're offline. Reconnect to send your introduction.");
      return;
    }
    const validated = validateChatText(text, INTRO_MAX_CODE_POINTS);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    const keyToSend =
      submittedText !== null && validated.text === submittedText
        ? clientMessageId
        : crypto.randomUUID();
    if (keyToSend !== clientMessageId) {
      setClientMessageId(keyToSend);
    }
    setSubmittedText(validated.text);
    setSubmitting(true);
    setError(null);
    setErrorCode(undefined);
    setExistingId(undefined);

    try {
      const result = await sendIntroduction({
        flightId: String(flightId),
        recipientUserId,
        clientMessageId: keyToSend,
        text: validated.text,
      });
      onSent(result.conversation, result.message);
    } catch (err) {
      if (err instanceof ApiError && err.code === "CONVERSATION_EXISTS" && err.conversationId) {
        setExistingId(err.conversationId);
      }
      if (err instanceof ApiError && err.code === "IDEMPOTENCY_KEY_REUSED") {
        setClientMessageId(crypto.randomUUID());
        setSubmittedText(null);
      }
      if (err instanceof ApiError && err.retryAfterSeconds && !isPermanentChatError(err)) {
        setRetryDisabledUntil(Date.now() + err.retryAfterSeconds * 1000);
      }
      setErrorCode(err instanceof ApiError ? err.code : undefined);
      setError(describeChatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ChatModalShell
      open={open}
      title={`Say hello to ${recipientLabel}`}
      description={`Flight ${flightNumber}. You can send one introduction message. Chat unlocks only if they reply.`}
      busy={submitting}
      onClose={onClose}
    >
      <form className="chat-form" onSubmit={(e) => void handleSubmit(e)}>
        <div className="field">
          <div className="chat-field-row">
            <label htmlFor={textareaId} className="field__label">
              Your introduction
            </label>
            <span
              className={
                isOverLimit
                  ? "chat-counter chat-counter--error"
                  : "chat-counter"
              }
              aria-live="polite"
            >
              {codePoints} / {INTRO_MAX_CODE_POINTS}
            </span>
          </div>
          <textarea
            id={textareaId}
            className="input chat-textarea"
            rows={4}
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Hi! Heading to the same flight — up for a quick coffee at the gate?"
            disabled={submitting}
          />
          <p className="field__hint">Plain text only. Keep your trip visible to send an intro.</p>
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            <Icon name="alert" size={16} />
            <div className="chat-alert-copy">
              <span>{error}</span>
              {errorCode === "TRIP_VISIBILITY_REQUIRED" && (
                <Link to="/trips" className="chat-inline-link" onClick={onClose}>
                  Go to My Trips
                </Link>
              )}
              {existingId && (
                <button
                  type="button"
                  className="chat-inline-link"
                  onClick={() => onOpenExisting(existingId)}
                >
                  Open existing conversation
                </button>
              )}
            </div>
          </div>
        )}

        <div className="modal-actions">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={isOverLimit || !text.trim()}
          >
            <Icon name="send" size={15} />
            <span>{submittedText ? "Retry send" : "Send introduction"}</span>
          </Button>
        </div>
      </form>
    </ChatModalShell>
  );
}

export function ConfirmActionDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  busy = false,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ChatModalShell open={open} title={title} description={message} busy={busy} onClose={onCancel}>
      {error && (
        <div className="alert alert--error" role="alert" style={{ marginBottom: 14 }}>
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </div>
      )}
      <div className="modal-actions">
        <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          variant={danger ? "primary" : "secondary"}
          loading={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </ChatModalShell>
  );
}

const REPORT_REASONS: Array<{ value: ChatReportReason; label: string }> = [
  { value: "HARASSMENT", label: "Harassment or abuse" },
  { value: "SPAM", label: "Spam or solicitation" },
  { value: "SAFETY", label: "Safety concern" },
  { value: "OTHER", label: "Other" },
];

export function ReportDialog({
  open,
  conversationId,
  selectedMessage,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  conversationId: string;
  selectedMessage: ChatMessage | null;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const reasonId = useId();
  const descId = useId();
  const [reason, setReason] = useState<ChatReportReason>("SAFETY");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason("SAFETY");
    setDescription("");
    setSubmitting(false);
    setError(null);
  }, [open, selectedMessage?.id]);

  const count = countCodePoints(description);
  const overLimit = count > REPORT_DESCRIPTION_MAX_CODE_POINTS;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || overLimit) return;
    let normalizedDesc: string | undefined;
    if (description.trim()) {
      const checked = validateChatText(description, REPORT_DESCRIPTION_MAX_CODE_POINTS);
      if (!checked.ok) {
        setError(checked.error);
        return;
      }
      normalizedDesc = checked.text;
    }

    setSubmitting(true);
    setError(null);
    try {
      await reportConversation(conversationId, {
        reason,
        ...(normalizedDesc ? { description: normalizedDesc } : {}),
        ...(selectedMessage ? { messageId: selectedMessage.id } : {}),
      });
      onSubmitted();
    } catch (err) {
      setError(describeChatError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ChatModalShell
      open={open}
      title="Report conversation"
      description="Reports are private. No notification is sent to the other passenger. Only the selected message below is attached as evidence."
      busy={submitting}
      onClose={onClose}
    >
      <form className="chat-form" onSubmit={(e) => void handleSubmit(e)}>
        {selectedMessage && (
          <div className="chat-report-evidence">
            <span className="field__label">Selected message evidence</span>
            <p className="chat-report-evidence__text">{selectedMessage.text}</p>
          </div>
        )}

        <div className="field">
          <label htmlFor={reasonId} className="field__label">
            Reason
          </label>
          <select
            id={reasonId}
            className="input"
            value={reason}
            disabled={submitting}
            onChange={(e) => setReason(e.target.value as ChatReportReason)}
          >
            {REPORT_REASONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <div className="chat-field-row">
            <label htmlFor={descId} className="field__label">
              Additional context (optional)
            </label>
            <span className={overLimit ? "chat-counter chat-counter--error" : "chat-counter"}>
              {count} / {REPORT_DESCRIPTION_MAX_CODE_POINTS}
            </span>
          </div>
          <textarea
            id={descId}
            className="input chat-textarea"
            rows={3}
            value={description}
            disabled={submitting}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share brief context if helpful."
          />
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-actions">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting} disabled={overLimit}>
            Submit report
          </Button>
        </div>
      </form>
    </ChatModalShell>
  );
}

export function BlockedUsersDialog({
  open,
  onClose,
  onUnblocked,
}: {
  open: boolean;
  onClose: () => void;
  onUnblocked: () => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadPage(nextCursor?: string) {
    setLoading(true);
    setError(null);
    try {
      const page = await listBlockedUsers({ cursor: nextCursor, limit: 30 });
      setIds((prev) => {
        if (!nextCursor) return page.items;
        const seen = new Set(prev);
        return [...prev, ...page.items.filter((id) => !seen.has(id))];
      });
      setCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(describeChatError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setIds([]);
    setCursor(null);
    setHasMore(false);
    void loadPage();
  }, [open]);

  async function handleUnblock(userId: string) {
    setUnblockingId(userId);
    setError(null);
    try {
      await unblockUser(userId);
      setIds((prev) => prev.filter((id) => id !== userId));
      onUnblocked();
    } catch (err) {
      setError(describeChatError(err));
    } finally {
      setUnblockingId(null);
    }
  }

  return (
    <ChatModalShell
      open={open}
      title="Blocked passengers"
      description="Unblocking lets future flights match again. Conversations closed by a block stay closed."
      busy={Boolean(unblockingId)}
      onClose={onClose}
    >
      {error && (
        <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </div>
      )}
      {loading && ids.length === 0 ? (
        <p className="chat-muted">Loading blocked passengers…</p>
      ) : ids.length === 0 ? (
        <p className="chat-muted">You haven&apos;t blocked anyone.</p>
      ) : (
        <ul className="chat-block-list">
          {ids.map((id) => (
            <li key={id} className="chat-block-list__item">
              <span className="mono chat-block-list__id">{id}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={unblockingId === id}
                onClick={() => void handleUnblock(id)}
              >
                Unblock
              </Button>
            </li>
          ))}
        </ul>
      )}
      {hasMore && cursor && (
        <div style={{ marginTop: 12 }}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={loading}
            onClick={() => void loadPage(cursor)}
          >
            Load more
          </Button>
        </div>
      )}
      <div className="modal-actions" style={{ marginTop: 16 }}>
        <Button type="button" variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </ChatModalShell>
  );
}
