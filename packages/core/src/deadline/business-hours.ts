import { TZDate } from "@date-fns/tz";
import { addDays, addMinutes, differenceInMinutes, set } from "date-fns";

export type BusinessHours = {
  timeZone: string;
  weekdays: readonly number[];
  opensAtHour: number;
  closesAtHour: number;
};

export function businessMinutesPerDay(hours: BusinessHours): number {
  return (hours.closesAtHour - hours.opensAtHour) * 60;
}

export function addBusinessMinutes(start: Date, minutes: number, hours: BusinessHours): Date {
  let cursor = moveIntoBusinessHours(new TZDate(start.getTime(), hours.timeZone), hours);
  let remaining = minutes;
  for (;;) {
    const available = differenceInMinutes(closingOf(cursor, hours), cursor);
    if (remaining <= available) {
      return new Date(addMinutes(cursor, remaining).getTime());
    }
    remaining -= available;
    cursor = nextOpeningAfter(cursor, hours);
  }
}

function moveIntoBusinessHours(moment: TZDate, hours: BusinessHours): TZDate {
  if (!isBusinessDay(moment, hours) || moment >= closingOf(moment, hours)) {
    return nextOpeningAfter(moment, hours);
  }
  const opening = openingOf(moment, hours);
  return moment < opening ? opening : moment;
}

function nextOpeningAfter(moment: TZDate, hours: BusinessHours): TZDate {
  let day = addDays(openingOf(moment, hours), 1);
  while (!isBusinessDay(day, hours)) {
    day = addDays(day, 1);
  }
  return day;
}

function isBusinessDay(moment: TZDate, hours: BusinessHours): boolean {
  return hours.weekdays.includes(moment.getDay());
}

function openingOf(moment: TZDate, hours: BusinessHours): TZDate {
  return set(moment, { hours: hours.opensAtHour, minutes: 0, seconds: 0, milliseconds: 0 });
}

function closingOf(moment: TZDate, hours: BusinessHours): TZDate {
  return set(moment, { hours: hours.closesAtHour, minutes: 0, seconds: 0, milliseconds: 0 });
}
