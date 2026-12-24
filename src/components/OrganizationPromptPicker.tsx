import { useEffect, useId, useRef, useState } from 'react';
import {
  organizationPrompt,
  organizationPromptOptions,
  type OrganizationPromptLevel,
} from '../lib/organization-prompts';
import OrganizationViewIcon from './OrganizationViewIcon';
import '../styles/organization-prompt.css';

export default function OrganizationPromptPicker() {
  const [ready, setReady] = useState(false);
  const [level, setLevel] = useState<OrganizationPromptLevel>('beginner');
  const [copyStatus, setCopyStatus] = useState<'copied' | 'manual'>();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLTextAreaElement>(null);
  const copyAttempt = useRef(0);
  const id = useId();
  const prompt = organizationPrompt(level);

  useEffect(() => setReady(true), []);

  function resetCopyStatus() {
    copyAttempt.current += 1;
    setCopyStatus(undefined);
  }

  async function copyPrompt() {
    const attempt = ++copyAttempt.current;
    try {
      await navigator.clipboard.writeText(prompt);
      if (copyAttempt.current === attempt) setCopyStatus('copied');
    } catch {
      if (copyAttempt.current !== attempt) return;
      preview.current?.focus();
      preview.current?.select();
      setCopyStatus('manual');
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="button secondary-button organization-prompt-trigger"
        aria-haspopup="dialog"
        disabled={!ready}
        onClick={() => dialog.current?.showModal()}
      >
        <OrganizationViewIcon name="sparkles" className="view-action-icon" />
        Find with AI
      </button>
      <dialog
        ref={dialog}
        className="organization-prompt-dialog"
        aria-labelledby={`${id}-title`}
        onClose={() => {
          resetCopyStatus();
          trigger.current?.focus();
        }}
      >
        <header className="organization-prompt-header">
          <h2 id={`${id}-title`}>Find organizations with AI</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close AI prompts"
            onClick={() => dialog.current?.close()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
            </svg>
          </button>
        </header>
        <p className="organization-prompt-description">
          Choose your experience level and copy a prompt into your AI assistant.
          Fill in the placeholders or answer its questions to get a personalized
          shortlist and comparison link.
        </p>
        <fieldset className="organization-prompt-options">
          <legend>Experience level</legend>
          {organizationPromptOptions.map((option) => (
            <label
              key={option.value}
              className="organization-prompt-option"
              data-selected={level === option.value}
            >
              <input
                type="radio"
                name={`${id}-experience`}
                value={option.value}
                checked={level === option.value}
                onChange={() => {
                  resetCopyStatus();
                  setLevel(option.value);
                }}
              />
              <span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="organization-prompt-label" htmlFor={`${id}-prompt`}>
          Prompt
        </label>
        <textarea
          id={`${id}-prompt`}
          ref={preview}
          className="organization-prompt-preview"
          rows={8}
          value={prompt}
          readOnly
        />
        <p className="organization-prompt-help">
          For assistants without web access,{' '}
          <a href="/api/organizations.json" download="organizations.json">
            download the directory data
          </a>{' '}
          and attach it alongside the prompt.
        </p>
        <div role="status" className="organization-prompt-status">
          {copyStatus && (
            <p className="notice-banner">
              {copyStatus === 'copied'
                ? 'Prompt copied. Paste it into your AI assistant.'
                : 'The prompt is selected. Copy it manually.'}
            </p>
          )}
        </div>
        <div className="organization-prompt-actions">
          <button
            className="button primary-button"
            type="button"
            onClick={copyPrompt}
          >
            <OrganizationViewIcon name="copy" className="view-action-icon" />
            Copy prompt
          </button>
        </div>
      </dialog>
    </>
  );
}
