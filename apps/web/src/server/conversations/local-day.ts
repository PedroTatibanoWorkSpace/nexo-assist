import { TZDate } from "@date-fns/tz";
import { policy } from "@nexo/core";
import { startOfDay } from "date-fns";

export function startOfLocalDay(moment: Date): Date {
  return new Date(startOfDay(new TZDate(moment.getTime(), policy.timeZone)).getTime());
}
