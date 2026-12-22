import { useEffect, useId, useRef, useState } from 'react';
import OrganizationViewIcon from './OrganizationViewIcon';

const copyNoticeDuration = 3000;

type CopyResult = {
  attempt: number;
  path: string;
  fallbackUrl?: string;
};

export function useShareLink(path?: string) {
  const [result, setResult] = useState<CopyResult>();
  const latestAttempt = useRef(0);

  useEffect(() => {
    setResult(undefined);
    return () => {
      latestAttempt.current += 1;
    };
  }, [path]);

  useEffect(() => {
    if (!result || result.fallbackUrl) return;
    const timeout = window.setTimeout(() => {
      setResult((current) => (current === result ? undefined : current));
    }, copyNoticeDuration);
    return () => window.clearTimeout(timeout);
  }, [result]);

  async function copyShareLink() {
    if (!path) return;
    const attempt = ++latestAttempt.current;
    const url = new URL(path, window.location.origin).href;
    let fallbackUrl: string | undefined;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      fallbackUrl = url;
    }
    if (attempt === latestAttempt.current) {
      setResult({ attempt, path, fallbackUrl });
    }
  }

  return {
    copyShareLink,
    copyResult: result?.path === path ? result : undefined,
  };
}

export function ShareLinkButton({
  onCopy,
  iconOnly = false,
}: {
  onCopy: () => void;
  iconOnly?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const label = 'Copy share link';

  useEffect(() => {
    setReady(true);
  }, []);

  return (
    <button
      className={iconOnly ? 'icon-button' : 'button secondary-button'}
      type="button"
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      disabled={!ready}
      onClick={onCopy}
    >
      <OrganizationViewIcon name="share" className="view-action-icon" />
      {!iconOnly && label}
    </button>
  );
}

export function ShareLinkNotice({ result }: { result?: CopyResult }) {
  const fieldId = useId();
  const copyField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (result?.fallbackUrl) {
      copyField.current?.focus();
      copyField.current?.select();
    }
  }, [result]);

  return (
    <>
      <div className="share-link-status" role="status">
        {result && (
          <p
            key={result.attempt}
            className={
              result.fallbackUrl
                ? 'notice-banner'
                : 'notice-banner share-link-success'
            }
            style={
              result.fallbackUrl
                ? undefined
                : { animationDuration: `${copyNoticeDuration}ms` }
            }
          >
            {result.fallbackUrl
              ? 'Copy the address from the share link field.'
              : 'Share link copied.'}
          </p>
        )}
      </div>
      {result?.fallbackUrl && (
        <div className="share-link-field">
          <label htmlFor={fieldId}>Share link</label>
          <input
            id={fieldId}
            ref={copyField}
            type="url"
            readOnly
            value={result.fallbackUrl}
          />
        </div>
      )}
    </>
  );
}
