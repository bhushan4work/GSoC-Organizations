import { useEffect, useState } from 'react';

const announcementDate = '2027-02-18T18:00:00Z';
const announcementTime = Date.parse(announcementDate);
const timelineUrl = 'https://developers.google.com/open-source/gsoc/timeline';

export default function ProgramAnnouncement() {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      const remaining = Math.max(
        0,
        Math.ceil((announcementTime - Date.now()) / 1000),
      );
      setRemainingSeconds(remaining);
      return remaining;
    };
    if (update() === 0) return;

    const timer = window.setInterval(() => {
      if (update() === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = remainingSeconds ?? 0;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    <aside
      className="notice-banner program-announcement"
      aria-label="GSoC 2027 announcement"
    >
      <p>
        <strong>GSoC 2027 has been announced.</strong>{' '}
        <a href="https://opensource.googleblog.com/2026/12/collaborate-code-create-gsoc-2027-is-here.html">
          Read Google’s announcement
        </a>
      </p>
      <div className="program-countdown">
        <a href={timelineUrl} target="_blank" rel="noreferrer">
          {seconds > 0
            ? 'Organizations announced in'
            : '2027 organization announcement'}
        </a>
        {seconds > 0 ? (
          <strong
            role="timer"
            aria-live="off"
            aria-label={`${days} days, ${hours} hours, ${minutes} minutes and ${remaining} seconds remaining`}
          >
            {days}d {pad(hours)}h {pad(minutes)}m {pad(remaining)}s
          </strong>
        ) : (
          <time dateTime={announcementDate}>Feb 18, 18:00 UTC</time>
        )}
      </div>
    </aside>
  );
}
