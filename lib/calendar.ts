// Appointment times are shown in Sri Lanka time, whatever the visitor's device is set to.
export const TIME_ZONE = "Asia/Colombo";

export function formatDateTime(value: string | Date) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(value: string | Date) {
  return new Date(value).toLocaleTimeString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
}

const googleDate = (value: string | Date) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// "Add to my Google Calendar" link for the customer's own calendar
export function googleCalendarLink(a: { subject: string; reference: string; startAt: string; endAt: string; mode?: string }) {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: `Denula: ${a.subject}`,
    dates: `${googleDate(a.startAt)}/${googleDate(a.endAt)}`,
    details: `Appointment with Denula International.\nReference: ${a.reference}`,
    location: a.mode == "IN_PERSON" || !a.mode ? "Denula International, 147/B Welivita, Kaduwela" : "",
    ctz: TIME_ZONE,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
