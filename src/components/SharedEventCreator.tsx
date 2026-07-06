import { useEffect, useState } from "react";
import { createSharedEvent, type CreatedSharedEvent } from "../api/sharedEvents";
import { localDateKey } from "../domain/time";

const FALLBACK_TIMEZONE = "UTC";

type SharedEventCreatorProps = {
  initialDurationMinutes?: number;
  initialTargetDate?: string;
  initialTitle?: string;
  plannerTimezone: string;
};

export function SharedEventCreator({
  initialDurationMinutes,
  initialTargetDate,
  initialTitle,
  plannerTimezone
}: SharedEventCreatorProps) {
  const [title, setTitle] = useState(initialTitle ?? "Planning session");
  const [targetDate, setTargetDate] = useState(initialTargetDate ?? localDateKey(new Date()));
  const [durationMinutes, setDurationMinutes] = useState(initialDurationMinutes ?? 60);
  const [createdEvent, setCreatedEvent] = useState<CreatedSharedEvent | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (initialTargetDate) {
      setTargetDate(initialTargetDate);
    }
  }, [initialTargetDate]);

  useEffect(() => {
    if (initialTitle) {
      setTitle(initialTitle);
    }
  }, [initialTitle]);

  useEffect(() => {
    if (initialDurationMinutes) {
      setDurationMinutes(initialDurationMinutes);
    }
  }, [initialDurationMinutes]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("Creating event...");

    try {
      const result = await createSharedEvent({
        title,
        targetDate,
        durationMinutes,
        plannerTimezone: plannerTimezone || FALLBACK_TIMEZONE
      });
      setCreatedEvent(result);
      setStatus("Event link ready.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create event.");
    }
  }

  async function handleCopy(value: string, successMessage: string) {
    try {
      await copyText(value);
      setStatus(successMessage);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not copy link.");
    }
  }

  const inviteHref = createdEvent ? absoluteUrl(createdEvent.inviteUrl) : "";
  const adminHref = createdEvent ? absoluteUrl(createdEvent.adminUrl) : "";

  return (
    <section className="shared-creator" aria-label="Create shared event">
      <form className="shared-creator-form" onSubmit={handleSubmit}>
        <label>
          <span>Shared event</span>
          <input
            aria-label="Shared event title"
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </label>

        <label>
          <span>Day</span>
          <input
            aria-label="Shared event day"
            onChange={(event) => setTargetDate(event.target.value)}
            type="date"
            value={targetDate}
          />
        </label>

        <label>
          <span>Duration</span>
          <select
            aria-label="Shared event duration"
            onChange={(event) => setDurationMinutes(Number(event.target.value))}
            value={durationMinutes}
          >
            <option value={30}>30m</option>
            <option value={45}>45m</option>
            <option value={60}>1h</option>
            <option value={90}>1h 30m</option>
            <option value={120}>2h</option>
          </select>
        </label>

        <button type="submit">Generate link</button>
      </form>

      {createdEvent ? (
        <div className="shared-links">
          <a href={createdEvent.inviteUrl}>Invite link</a>
          <button onClick={() => handleCopy(inviteHref, "Invite link copied.")} type="button">
            Copy invite
          </button>
          <a href={createdEvent.adminUrl}>Planner view</a>
          <button onClick={() => handleCopy(adminHref, "Planner link copied.")} type="button">
            Copy planner
          </button>
        </div>
      ) : null}

      {status ? <p className="shared-status">{status}</p> : null}
    </section>
  );
}

function absoluteUrl(path: string): string {
  return new URL(path, window.location.origin).toString();
}

async function copyText(value: string) {
  if (!navigator.clipboard) {
    throw new Error("Clipboard is not available in this browser.");
  }

  await navigator.clipboard.writeText(value);
}
