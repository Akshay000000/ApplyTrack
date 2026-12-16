import { STATUSES } from './constants';
import { todayInput } from './dates';

// Mirrors the server rules so users get instant feedback. The server still
// validates everything: this is for convenience, not security.
export function validateApplication(form) {
  const errors = {};
  const company = form.company?.trim() ?? '';
  const role = form.role?.trim() ?? '';

  if (!company) errors.company = 'Company is required';
  else if (company.length > 100) errors.company = 'Keep it under 100 characters';

  if (!role) errors.role = 'Role is required';
  else if (role.length > 100) errors.role = 'Keep it under 100 characters';

  if (form.jobUrl) {
    try {
      const u = new URL(form.jobUrl);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error('bad protocol');
    } catch {
      errors.jobUrl = 'Job URL must be a valid http(s) link';
    }
  }

  if (form.status && !STATUSES.includes(form.status)) errors.status = 'Unknown status';

  // ISO yyyy-mm-dd strings compare correctly as plain strings.
  if (form.appliedOn && form.appliedOn > todayInput()) errors.appliedOn = 'Applied date cannot be in the future';
  if (form.appliedOn && form.followUpOn && form.followUpOn < form.appliedOn) {
    errors.followUpOn = 'Follow-up date must be on or after the applied date';
  }

  if ((form.notes?.length ?? 0) > 2000) errors.notes = 'Notes are limited to 2000 characters';
  return errors;
}

// Turns the API's [{ field, message }] list into { field: message }.
export function fieldErrorsFrom(details = []) {
  return details.reduce(
    (acc, d) => (d.field && !acc[d.field] ? { ...acc, [d.field]: d.message } : acc),
    {}
  );
}
