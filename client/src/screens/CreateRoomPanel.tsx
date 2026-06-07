import { useState } from 'react';
import type { Language, Visibility } from '@hangman/shared';
import { languageFlag, languageLabel } from '../labels.js';

interface CreateRoomPanelProps {
  onCreate: (visibility: Visibility, language: Language) => void;
  onCancel: () => void;
}

export function CreateRoomPanel({ onCreate, onCancel }: CreateRoomPanelProps) {
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [language, setLanguage] = useState<Language>('en');

  return (
    <div className="panel panel--poster">
      <h2 className="panel__heading">Set Up Your Table</h2>

      <p className="field-label">Who can sit down?</p>
      <div className="choice-row">
        {(['public', 'private'] as Visibility[]).map((option) => (
          <button
            key={option}
            type="button"
            className="choice"
            aria-pressed={visibility === option}
            onClick={() => setVisibility(option)}
          >
            {option === 'public' ? 'Public — listed in the saloon' : 'Private — invite only'}
          </button>
        ))}
      </div>

      <p className="field-label">Word language</p>
      <div className="choice-row">
        {(['en', 'nl'] as Language[]).map((option) => (
          <button
            key={option}
            type="button"
            className="choice"
            aria-pressed={language === option}
            onClick={() => setLanguage(option)}
          >
            {languageFlag(option)} {languageLabel(option)}
          </button>
        ))}
      </div>

      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={() => onCreate(visibility, language)}>
          Deal Me In
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
