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
  map: MapPosition;
};

export type CandidateEvent = {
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
