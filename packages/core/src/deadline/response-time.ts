import { addHours } from "date-fns";
import { addBusinessMinutes, type BusinessHours, businessMinutesPerDay } from "./business-hours";

export type ResponseTime = {
  amount: number;
  unit: "hours" | "business_hours" | "business_days";
};

export function addResponseTime(
  start: Date,
  responseTime: ResponseTime,
  hours: BusinessHours,
): Date {
  switch (responseTime.unit) {
    case "hours":
      return addHours(start, responseTime.amount);
    case "business_hours":
      return addBusinessMinutes(start, responseTime.amount * 60, hours);
    case "business_days":
      return addBusinessMinutes(start, responseTime.amount * businessMinutesPerDay(hours), hours);
  }
}

export function describeResponseTime(responseTime: ResponseTime): string {
  const { amount, unit } = responseTime;
  switch (unit) {
    case "hours":
      return `${amount} h`;
    case "business_hours":
      return `${amount} h úteis`;
    case "business_days":
      return amount === 1 ? "1 dia útil" : `${amount} dias úteis`;
  }
}
