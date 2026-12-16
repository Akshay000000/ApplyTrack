import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from './ApplicationForm';
import { ApiError } from '../api/client';

describe('ApplicationForm', () => {
  it('blocks submit and shows errors when required fields are empty', async () => {
    const onSubmit = vi.fn();
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
  });

  it('submits the trimmed-ready form values', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText('Company *'), 'Frigga Cloud');
    await userEvent.type(screen.getByLabelText('Role *'), 'SDE Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ company: 'Frigga Cloud', role: 'SDE Intern', status: 'wishlist' }));
  });

  it('shows the server error, e.g. a duplicate (409)', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(409, 'An application for this company and role already exists'));
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Role *'), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    expect(screen.getByRole('button', { name: 'Add application' })).toBeEnabled();
  });

  it('leaves status out of the body when editing', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    const app = { id: '1', company: 'Acme', role: 'Intern', status: 'applied', appliedOn: '2026-12-01T00:00:00.000Z', statusHistory: [] };
    render(<ApplicationForm initial={app} onSubmit={onSubmit} onCancel={() => {}} />);
    expect(screen.getByLabelText('Applied on')).toHaveValue('2026-12-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('status');
  });
});
