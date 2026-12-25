// End-to-end-ish DOM smoke tests: auth gate → dashboard → assistant →
// admin gating, using the local demo mode (no backend).

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // Router navigations persist in jsdom's history — reset to the root route.
  window.history.replaceState({}, '', '/');
});

async function signInAsDemo(user: ReturnType<typeof userEvent.setup>, which: 'user' | 'admin' = 'user') {
  const label = which === 'user' ? 'Continue as demo user' : 'Continue as demo admin';
  await waitFor(() => expect(screen.getAllByText(label).length).toBeGreaterThan(0));
  await user.click(screen.getByText(label));
}

describe('NFT AI AGENT app', () => {
  it('shows the auth screen when signed out', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getAllByText('Sign in').length).toBeGreaterThan(0));
    expect(screen.getByText(/Local demo mode/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue as demo user' })).toBeInTheDocument();
  });

  it('signs in a demo user and renders the dashboard', async () => {
    const user = userEvent.setup();
    render(<App />);
    await signInAsDemo(user);
    expect(await screen.findByRole('heading', { name: /Welcome to/i })).toBeInTheDocument();
    expect(screen.getByText('Total NFT Projects')).toBeInTheDocument();
    expect(screen.getByText('Artworks Created')).toBeInTheDocument();
    expect(screen.getByText('Recent activities')).toBeInTheDocument();
  });

  it('navigates to the assistant and receives a labelled demo reply', async () => {
    const user = userEvent.setup();
    render(<App />);
    await signInAsDemo(user);
    await screen.findByRole('heading', { name: /Welcome to/i });

    await user.click(await screen.findByRole('link', { name: /AI Assistant/ }));
    // start a fresh conversation so the suggestions/empty state are visible
    await user.click(await screen.findByRole('button', { name: 'New' }));
    expect(await screen.findByText(/Ask the assistant anything/i)).toBeInTheDocument();

    const suggestion = await screen.findByRole('button', { name: 'Explain how NFT minting works step by step' });
    await user.click(suggestion);

    const demoMarks = await screen.findAllByText('Demo reply', undefined, { timeout: 5000 });
    expect(demoMarks.length).toBeGreaterThan(0);
    expect(screen.getByText(/No AI model was contacted/i)).toBeInTheDocument();
  }, 15000);

  it('hides the admin page from regular users', async () => {
    const user = userEvent.setup();
    render(<App />);
    await signInAsDemo(user);
    await screen.findByRole('heading', { name: /Welcome to/i });
    expect(screen.queryByRole('link', { name: /Admin/ })).not.toBeInTheDocument();
  });

  it('lets the demo admin open the admin center', async () => {
    const user = userEvent.setup();
    render(<App />);
    await signInAsDemo(user, 'admin');
    await screen.findByRole('heading', { name: /Welcome to/i });
    const adminLink = await screen.findByRole('link', { name: /Admin/ });
    await user.click(adminLink);
    expect(await screen.findByText(/Admin Control Center/i)).toBeInTheDocument();
    expect(screen.getByText(/Total registered users/i)).toBeInTheDocument();
  });
});
