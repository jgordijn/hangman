import type { Language } from '../shared/models.js';
import type { AppError } from './state.js';

export const LANGUAGE_LABELS: Record<Language, string> = {
  nl: 'Nederlands',
  en: 'English',
};

export function LanguageBadge({ language }: { language: Language }) {
  return (
    <span className={`badge badge-lang-${language}`}>
      {language.toUpperCase()}
    </span>
  );
}

export function ErrorBanner({
  error,
  onDismiss,
}: {
  error: AppError;
  onDismiss: () => void;
}) {
  return (
    <div className="error-banner" role="alert">
      <span>🌵 {error.message}</span>
      <button aria-label="Dismiss" onClick={onDismiss}>
        ×
      </button>
    </div>
  );
}

/** Extracts a room code from a pasted direct link or a bare code. */
export function parseRoomRef(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/room\/([^/?#]+)/);
  return (match ? match[1] : trimmed).trim();
}
