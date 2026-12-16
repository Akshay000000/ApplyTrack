// The API stores dates as UTC midnight (from <input type="date">). Reading
// them back in UTC avoids showing the previous day in time zones west of UTC.
export function toInputDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

// Today's local calendar date as yyyy-mm-dd, matching what a date input holds.
export function todayInput() {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
}
