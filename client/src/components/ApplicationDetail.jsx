import { api } from '../api/client';
import useApi from '../hooks/useApi';
import { STATUS_LABELS } from '../utils/constants';
import { formatDate } from '../utils/dates';
import Alert from './Alert';
import StatusBadge from './StatusBadge';

// Fetches the latest copy so history is current even if the list is stale.
export default function ApplicationDetail({ id, refreshKey, onEdit }) {
  const { data: a, loading, error } = useApi(() => api.get(id), [id, refreshKey]);

  if (error) return <Alert>{error.message}</Alert>;
  if (loading && !a) return <p className="muted">Loading…</p>;

  return (
    <div className="stack detail">
      <div className="detail-head">
        <div>
          <h3>{a.role}</h3>
          <p className="muted">{a.company}{a.location && ` · ${a.location}`}</p>
        </div>
        <StatusBadge status={a.status} />
      </div>
      <dl className="meta">
        <dt>Applied</dt><dd>{formatDate(a.appliedOn)}</dd>
        <dt>Follow up</dt><dd>{formatDate(a.followUpOn)}</dd>
        <dt>Posting</dt>
        <dd>{a.jobUrl ? <a href={a.jobUrl} target="_blank" rel="noreferrer noopener">Open link</a> : '—'}</dd>
      </dl>
      {a.notes && <p className="notes">{a.notes}</p>}
      <section>
        <h4>Status history</h4>
        <ol className="timeline">
          {[...a.statusHistory].reverse().map((h, i) => (
            <li key={`${h.status}-${h.changedAt}-${i}`}>
              <strong>{STATUS_LABELS[h.status]}</strong>
              <span className="muted"> · {new Date(h.changedAt).toLocaleString()}</span>
              {h.note && <div className="muted">{h.note}</div>}
            </li>
          ))}
        </ol>
      </section>
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={() => onEdit(a)}>Edit</button>
      </div>
    </div>
  );
}
