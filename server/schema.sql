CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  target_date date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  planner_timezone text NOT NULL,
  share_token text NOT NULL UNIQUE,
  admin_token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS availability_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  participant_name text NOT NULL,
  timezone text NOT NULL,
  availability_ranges_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, participant_name)
);

CREATE INDEX IF NOT EXISTS events_share_token_idx ON events (share_token);
CREATE INDEX IF NOT EXISTS events_admin_token_idx ON events (admin_token);
CREATE INDEX IF NOT EXISTS availability_responses_event_id_idx ON availability_responses (event_id);
