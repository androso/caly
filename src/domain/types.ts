export type ClockTime = string;

export type MapPosition = {
  xPercent: number;
  yPercent: number;
};

export type Participant = {
  id: string;
  name: string;
  email: string;
  timezone: string;
  locationLabel: string;
  preferredStart: ClockTime;
  preferredEnd: ClockTime;
  color: string;
};

export type CalendarEvent = {
  id: string;
  title: string;
  startUtc: string;
  endUtc: string;
  createdAt: string;
  updatedAt: string;
};

export type CoverageResult = {
  participant: Participant;
  covered: boolean;
  reason: string;
};

export type AvailabilityRange = {
  startMinute: number;
  endMinute: number;
};

export type SharedEvent = {
  id: string;
  title: string;
  targetDate: string;
  durationMinutes: number;
  plannerTimezone: string;
  shareToken: string;
  adminToken?: string;
  createdAt: string;
  updatedAt: string;
};

export type AvailabilityResponse = {
  id: string;
  participantName: string;
  timezone: string;
  ranges: AvailabilityRange[];
  createdAt: string;
  updatedAt: string;
};

export type BestTimeSuggestion = {
  startUtc: string;
  endUtc: string;
  availableCount: number;
  participantCount: number;
};
