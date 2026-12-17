import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ApplicationList from './ApplicationList';
import { api } from '../api/client';

vi.mock('../api/client');

const mockApp = {
  id: '1',
  company: 'Test Company',
  role: 'SDE Intern',
  status: 'applied',
  appliedOn: '2023-01-01T00:00:00.000Z',
  followUpOn: '2023-02-01T00:00:00.000Z'
};

describe('ApplicationList', () => {
  const mockChangeStatus = vi.fn();

  beforeEach(() => {
    mockChangeStatus.mockClear();
    api.list.mockResolvedValue({
      items: [mockApp],
      pages: 1,
      total: 1,
      page: 1
    });
  });

  it('calls onStatusChange with note when Confirm is clicked', async () => {
    render(<ApplicationList onStatusChange={mockChangeStatus} />);

    // Wait for the list data to load
    const statusSelect = await screen.findByRole('combobox', { name: /Status for Test Company/i });

    // Change the status to trigger the modal
    await userEvent.selectOptions(statusSelect, 'interview');

    // The modal should appear
    await screen.findByRole('dialog', { name: /Change status/i });

    // Enter a note (spaces are preserved)
    const textarea = screen.getByLabelText(/Status note/i);
    await userEvent.type(textarea, "Changed status for follow-up");

    // Click Confirm
    const confirmButton = screen.getByRole('button', { name: /Confirm/i });
    await userEvent.click(confirmButton);

    expect(mockChangeStatus).toHaveBeenCalledWith(
      mockApp,
      'interview',
      "Changed status for follow-up"
    );
  });

  it('preserves spaces typed in the note', async () => {
    render(<ApplicationList onStatusChange={mockChangeStatus} />);

    const statusSelect = await screen.findByRole('combobox', { name: /Status for Test Company/i });
    await userEvent.selectOptions(statusSelect, 'interview');
    await screen.findByRole('dialog', { name: /Change status/i });

    const textarea = screen.getByLabelText(/Status note/i);
    await userEvent.type(textarea, "note with   spaces");

    expect(textarea.value).toBe("note with   spaces");
  });

  it('reverts the status to the previous value on Cancel', async () => {
    render(<ApplicationList onStatusChange={mockChangeStatus} />);

    const statusSelect = await screen.findByRole('combobox', { name: /Status for Test Company/i });
    await userEvent.selectOptions(statusSelect, 'interview');
    await screen.findByRole('dialog', { name: /Change status/i });

    const cancelButton = screen.getByRole('button', { name: /Cancel/i });
    await userEvent.click(cancelButton);

    // Modal closed and the select reverted to its previous value
    const revertedSelect = await screen.findByRole('combobox', { name: /Status for Test Company/i });
    expect(revertedSelect.value).toBe('applied');
    expect(mockChangeStatus).not.toHaveBeenCalled();
  });
});
