import type { Participant } from "./types";

export const PARTICIPANTS: Participant[] = [
  {
    id: "mikk",
    name: "Mikk Martin",
    email: "mikk@example.com",
    timezone: "Europe/Istanbul",
    locationLabel: "Istanbul",
    preferredStart: "09:00",
    preferredEnd: "22:00",
    color: "#ff6f3f",
    map: { xPercent: 57, yPercent: 39 }
  },
  {
    id: "tim",
    name: "Tim",
    email: "tim@example.com",
    timezone: "Europe/Berlin",
    locationLabel: "Berlin",
    preferredStart: "09:00",
    preferredEnd: "18:00",
    color: "#b9bec8",
    map: { xPercent: 51, yPercent: 36 }
  },
  {
    id: "elona",
    name: "Elona",
    email: "elona@example.com",
    timezone: "America/New_York",
    locationLabel: "New York",
    preferredStart: "07:00",
    preferredEnd: "20:00",
    color: "#ff4c7d",
    map: { xPercent: 25, yPercent: 42 }
  }
];
