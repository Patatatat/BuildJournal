import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';

describe('App Smoke & Navigation', () => {
  it('seeds sample data, renders Dashboard, and navigates across major views', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const user = userEvent.setup();

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('PulseKV').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('LogLens').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('link', { name: 'My Projects' }));
    expect(await screen.findByRole('heading', { name: 'My Projects', level: 2 })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Journal' }));
    expect(
      await screen.findByRole('heading', { name: 'Development Journal', level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Timeline' }));
    expect(
      await screen.findByRole('heading', { name: /Timeline & History/i, level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Tasks' }));
    expect(
      await screen.findByRole('heading', { name: /Tasks & Milestones/i, level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Knowledge Base' }));
    expect(
      await screen.findByRole('heading', { name: /Search & Knowledge Base/i, level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'AI Assistant' }));
    expect(
      await screen.findByRole('heading', { name: 'Local AI Assistant', level: 2 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(
      await screen.findByRole('heading', { name: /Settings & Data/i, level: 2 }),
    ).toBeInTheDocument();
  });
});
