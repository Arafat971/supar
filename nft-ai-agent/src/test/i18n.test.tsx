// Language toggle: English by default; switching to Arabic translates the
// shell + dashboard and flips <html dir> to RTL; switching back restores LTR.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

async function signInAsDemo(user: ReturnType<typeof userEvent.setup>) {
  const label = 'Continue as demo user';
  await waitFor(() => expect(screen.getAllByText(label).length).toBeGreaterThan(0));
  await user.click(screen.getByText(label));
}

describe('EN/AR localisation', () => {
  it('starts in English, switches the shell to Arabic with RTL, and switches back', async () => {
    const user = userEvent.setup();
    render(<App />);
    await signInAsDemo(user);

    // English by default
    expect(await screen.findByRole('heading', { name: /Welcome to/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('ltr');

    // Toggle to Arabic (topbar button; aria-label itself is localised)
    const langButton = () => screen.getByRole('button', { name: /^(Language|اللغة)$/ });
    await user.click(langButton());

    expect(await screen.findByRole('link', { name: 'لوحة التحكم' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /مرحباً بك في/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'المساعد الذكي' })).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');

    // Toggle back to English
    await user.click(langButton());
    expect(await screen.findByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  }, 15000);
});
