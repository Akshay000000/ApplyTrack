import { useState } from 'react';
import { api } from '../api/client';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { formatDate, todayInput, toInputDate } from '../utils/dates';
import Alert from './Alert';
import Modal from './Modal';

const SORTS = {
  '-createdAt': 'Newest first',
  createdAt: 'Oldest first',
  company: 'Company A–Z',
  '-company': 'Company Z–A',
  '-appliedOn': 'Applied (recent)',
  followUpOn: 'Follow-up (soonest)',
};

const ACTIVE = ['wishlist', 'applied', 'interview'];

export default function ApplicationList({ refreshKey, onOpen, onEdit, onDelete, onStatusChange }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(q);

  const { data, loading, error } = useApi(
    (signal) => api.list({ q: debouncedQ, status, sort, page, limit: 10 }, signal),
    [debouncedQ, status, sort, page, refreshKey]
  );

  // Any filter change starts again from page 1.
  const onFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const today = todayInput();

  return (
    <div className="stack">
      <div className="filters">
        <input
          type="search"
          placeholder="Search company, role or location"
          value={q}
          onChange={onFilter(setQ)}
          aria-label="Search"
        />
        <select value={status} onChange={onFilter(setStatus)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select value={sort} onChange={onFilter(setSort)} aria-label="Sort">
          {Object.entries(SORTS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>

      {error && <Alert>{error.message}</Alert>}

      {data && data.items.length === 0 && !loading ? (
        <div className="card empty">
          {q || status ? 'No applications match these filters.' : 'No applications yet. Add your first one.'}
        </div>
      ) : (
        <div className={`card table-wrap ${loading ? 'is-loading' : ''}`}>
          <table>
            <thead>
              <tr>
                <th>Company / Role</th>
                <th>Location</th>
                <th>Status</th>
                <th>Applied</th>
                <th>Follow up</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {data?.items.map((a) => {
                const overdue = a.followUpOn && ACTIVE.includes(a.status) && toInputDate(a.followUpOn) < today;
                return (
                  <tr key={a.id}>
                    <td>
                      <button type="button" className="link strong" onClick={() => onOpen(a)}>{a.company}</button>
                      <div className="muted">{a.role}</div>
                    </td>
                    <td>{a.location || '—'}</td>
                    <td>
                      <SelectStatus
                        app={a}
                        onChange={onStatusChange}
                        initialStatus={a.status}
                      />
                    </td>
                    <td>{formatDate(a.appliedOn)}</td>
                    <td className={overdue ? 'danger' : ''}>
                      {formatDate(a.followUpOn)}{overdue && ' · overdue'}
                    </td>
                    <td className="row-actions">
                      <button type="button" className="btn btn-sm" onClick={() => onEdit(a)}>Edit</button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => onDelete(a)}>Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pages > 1 && (
        <div className="pagination">
          <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages} · {data.total} total</span>
          <button type="button" className="btn btn-sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Compact inline component: when the user changes the status, open a small
// modal with a text box (max 300 chars). On Confirm we call onStatusChange(app.id,
// status, note); on Cancel we do nothing – the select stays at its previous value.
function SelectStatus({ app, onChange, initialStatus }) {
  const [open, setOpen] = useState(false);
  const [statusValue, setStatusValue] = useState(initialStatus);
  const [note, setNote] = useState('');

  const handleSelect = (e) => {
    e.preventDefault();
    setStatusValue(e.target.value);
    setOpen(true);
  };

  const handleConfirm = async () => {
    setOpen(false);
    if (onChange) {
      await onChange(app, statusValue, note);
    }
  };

  // Close the modal without saving: revert the select to its previous value.
  const closeWithoutSave = () => {
    setOpen(false);
    setStatusValue(initialStatus);
  };

  return open ? (
    <Modal title="Change status" onClose={closeWithoutSave}>
      <p className="muted">Add a note (optional, max 300 characters)</p>
      <textarea
        rows={2}
        placeholder="What happened?"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={300}
        aria-label="Status note"
      />
      <div className="actions">
        <button type="button" className="btn" onClick={handleConfirm}>Confirm</button>
        <button type="button" className="btn" onClick={closeWithoutSave}>Cancel</button>
      </div>
    </Modal>
  ) : (
    <select
      className={`status-select badge-${initialStatus}`}
      value={statusValue}
      onChange={handleSelect}
      aria-label={`Status for ${app.company}`}
    >
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
    </select>
  );
}
