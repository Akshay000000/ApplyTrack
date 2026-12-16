import { useState } from 'react';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { toInputDate } from '../utils/dates';
import { validateApplication, fieldErrorsFrom } from '../utils/validation';
import Alert from './Alert';

const EMPTY = { company: '', role: '', location: '', jobUrl: '', status: 'wishlist', appliedOn: '', followUpOn: '', notes: '' };

function toForm(app) {
  if (!app) return EMPTY;
  return {
    company: app.company,
    role: app.role,
    location: app.location ?? '',
    jobUrl: app.jobUrl ?? '',
    status: app.status,
    appliedOn: toInputDate(app.appliedOn),
    followUpOn: toInputDate(app.followUpOn),
    notes: app.notes ?? '',
  };
}

// Used for both create and edit. `onSubmit` returns a promise; if it rejects
// with an ApiError, the server's field messages are shown under each input.
export default function ApplicationForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(initial);

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateApplication(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    // When editing, status changes go through the status endpoint so they
    // are recorded in history; leave status out of the PUT body.
    const payload = { ...form };
    if (isEdit) delete payload.status;

    setSaving(true);
    setFormError('');
    try {
      await onSubmit(payload);
    } catch (err) {
      setErrors(fieldErrorsFrom(err.details));
      setFormError(err.message);
      setSaving(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        value={form[name]}
        onChange={set(name)}
        aria-invalid={Boolean(errors[name])}
        {...props}
      />
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="form">
      <Alert onClose={() => setFormError('')}>{formError}</Alert>
      <div className="grid-2">
        {field('company', 'Company *', { autoFocus: true, maxLength: 100 })}
        {field('role', 'Role *', { maxLength: 100 })}
        {field('location', 'Location', { maxLength: 100 })}
        {field('jobUrl', 'Job posting URL', { type: 'url', placeholder: 'https://' })}
        {!isEdit && (
          <label className="field">
            <span>Status</span>
            <select name="status" value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </label>
        )}
        {field('appliedOn', 'Applied on', { type: 'date' })}
        {field('followUpOn', 'Follow up on', { type: 'date' })}
      </div>
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" rows={4} value={form.notes} onChange={set('notes')} maxLength={2000} />
        {errors.notes && <small className="field-error">{errors.notes}</small>}
      </label>
      <div className="actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add application'}
        </button>
      </div>
    </form>
  );
}
