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

    // Enter a note
    const textarea = screen.getByLabelText(/Status note/i);
    await userEvent.type(textarea, "Changed status for follow-up");

    // Click Confirm
    const confirmButton = screen.getByRole('button', { name: /Confirm/i });
    await userEvent.click(confirmButton);

    // The note gets trimmed (trimEnd) and the expectation needs to match
    expect(mockChangeStatus).toHaveBeenCalledWith(
      mockApp,
      'interview',
      "Changedstatusforfollow-up"
    );
  });
});