import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import Alert from './components/Alert';
import ApplicationDetail from './components/ApplicationDetail';
import ApplicationForm from './components/ApplicationForm';
import ApplicationList from './components/ApplicationList';
import Dashboard from './components/Dashboard';
import Modal from './components/Modal';
import { STATUS_LABELS } from './utils/constants';

export default function App() {
  const [view, setView] = useState('applications');
  // modal: null | { type: 'create' } | { type: 'edit', app } | { type: 'view', id }
  const [modal, setModal] = useState(null);
  // Bumping this re-fetches every list/stat view after a change.
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState(null);

  const refresh = () => setRefreshKey((k) => k + 1);
  const close = useCallback(() => setModal(null), []);
  const notify = (kind, text) => setToast({ kind, text });

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function handleCreate(data) {
    const created = await api.create(data);
    close();
    refresh();
    notify('success', `Added ${created.company}`);
  }

  async function handleUpdate(id, data) {
    const updated = await api.update(id, data);
    close();
    refresh();
    notify('success', `Saved ${updated.company}`);
  }

  async function handleStatusChange(app, status, note) {
    try {
      await api.changeStatus(app.id, status, note);
      refresh();
      const noteText = note ? ` with note: "${note}"` : '';
      notify('success', `${app.company} moved to ${STATUS_LABELS[status]}${noteText}`);
    } catch (err) {
      notify('error', err.message);
    }
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete ${app.role} at ${app.company}? This cannot be undone.`)) return;
    try {
      await api.remove(app.id);
      refresh();
      notify('success', `Deleted ${app.company}`);
    } catch (err) {
      notify('error', err.message);
    }
  }

  const open = (app) => setModal({ type: 'view', id: app.id });
  const edit = (app) => setModal({ type: 'edit', app });

  return (
    <div className="app">
      <header className="topbar">
        <h1>ApplyTrack</h1>
        <nav className="tabs" aria-label="Views">
          {['applications', 'dashboard'].map((v) => (
            <button key={v} type="button" className={view === v ? 'tab active' : 'tab'} onClick={() => setView(v)} aria-pressed={view === v}>
              {v === 'applications' ? 'Applications' : 'Dashboard'}
            </button>
          ))}
        </nav>
        <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>+ Add application</button>
      </header>

      <main>
        {toast && <Alert kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Alert>}
        {view === 'dashboard' ? (
          <Dashboard refreshKey={refreshKey} onOpen={open} />
        ) : (
          <ApplicationList
            refreshKey={refreshKey}
            onOpen={open}
            onEdit={edit}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
          />
        )}
      </main>

      {modal?.type === 'create' && (
        <Modal title="Add application" onClose={close}>
          <ApplicationForm onSubmit={handleCreate} onCancel={close} />
        </Modal>
      )}
      {modal?.type === 'edit' && (
        <Modal title={`Edit ${modal.app.company}`} onClose={close}>
          <ApplicationForm initial={modal.app} onSubmit={(d) => handleUpdate(modal.app.id, d)} onCancel={close} />
        </Modal>
      )}
      {modal?.type === 'view' && (
        <Modal title="Application" onClose={close}>
          <ApplicationDetail id={modal.id} refreshKey={refreshKey} onEdit={edit} />
        </Modal>
      )}
    </div>
  );
}
