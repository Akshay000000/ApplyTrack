import { api } from '../api/client';
import useApi from '../hooks/useApi';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { formatDate } from '../utils/dates';
import Alert from './Alert';
import StatusBadge from './StatusBadge';

function FollowUpList({ title, items, empty, tone, onOpen }) {
  return (
    <section className="card">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="followups">
          {items.map((a) => (
            <li key={a.id}>
              <button type="button" className="link" onClick={() => onOpen(a)}>
                <strong>{a.company}</strong> · {a.role}
              </button>
              <span className={tone}>{formatDate(a.followUpOn)}</span>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard({ refreshKey, onOpen }) {
  const { data, loading, error } = useApi(() => api.stats(), [refreshKey]);

  if (error) return <Alert>{error.message}</Alert>;
  if (loading && !data) return <p className="muted">Loading…</p>;

  return (
    <div className="stack">
      <div className="stats">
        <div className="stat"><span>Total</span><strong>{data.total}</strong></div>
        {STATUSES.map((s) => (
          <div key={s} className={`stat stat-${s}`}>
            <span>{STATUS_LABELS[s]}</span>
            <strong>{data.byStatus[s]}</strong>
          </div>
        ))}
        <div className="stat" title="Share of applied jobs that reached an interview or offer">
          <span>Interview rate</span>
          <strong>{data.interviewRate}%</strong>
        </div>
      </div>
      <div className="grid-2">
        <FollowUpList title="Overdue follow-ups" items={data.overdueFollowUps} empty="Nothing overdue." tone="danger" onOpen={onOpen} />
        <FollowUpList title="Follow-ups in the next 7 days" items={data.upcomingFollowUps} empty="No follow-ups this week." tone="" onOpen={onOpen} />
      </div>
    </div>
  );
}
