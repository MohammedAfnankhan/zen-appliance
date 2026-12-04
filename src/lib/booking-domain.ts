import { MAX_PER_SLOT, TIME_SLOTS } from "@/lib/business";

const SERVICE_TIME_ZONE = "Asia/Kolkata";

export function getServiceDateToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SERVICE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) throw new Error("Could not read the service date.");
  return `${year}-${month}-${day}`;
}

export function isSlotPast(serviceDate: string, slot: string, now = new Date()): boolean {
  const today = getServiceDateToday(now);
  if (serviceDate < today) return true;
  if (serviceDate > today) return false;

  const slotIndex = TIME_SLOTS.indexOf(slot);
  if (slotIndex < 0) return true;

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SERVICE_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(timeParts.find((part) => part.type === "hour")?.value);
  const minute = Number(timeParts.find((part) => part.type === "minute")?.value);

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;
  return hour * 60 + minute >= (8 + slotIndex * 2) * 60;
}

export function getSlotStatus(bookedCount: number) {
  const remaining = Math.max(0, MAX_PER_SLOT - bookedCount);
  return { full: remaining === 0, remaining };
}