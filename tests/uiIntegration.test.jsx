// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

import App from '../src/App.jsx';
import { resetDbConnection, getAll, STORES } from '../src/services/storageService.js';

function setupMockSpeech({ transcriptToEmit, errorToEmit } = {}) {
  class MockSpeechRecognition {
    constructor() {
      this.lang = 'ta-IN';
      this.continuous = true;
      this.interimResults = true;
      this.maxAlternatives = 3;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
    }
    start() {
      setTimeout(() => {
        if (errorToEmit) {
          this.onerror?.({ error: errorToEmit });
          return;
        }
        if (transcriptToEmit !== undefined) {
          this.onresult?.({
            resultIndex: 0,
            results: [
              Object.assign([{ transcript: transcriptToEmit, confidence: 0.92 }], {
                isFinal: true,
              }),
            ],
          });
        }
        this.onend?.();
      }, 20);
    }
    stop() {
      this.onend?.();
    }
  }
  window.SpeechRecognition = MockSpeechRecognition;
  window.webkitSpeechRecognition = MockSpeechRecognition;
}

describe('ASHA Udhavi — Full Platform E2E UI & RBAC Integration Tests', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
    resetDbConnection();
    globalThis.indexedDB = new IDBFactory();
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('enforces RBAC between Worker, Supervisor, and Admin profiles', async () => {
    localStorage.setItem('asha_udhavi_lang', 'ta');
    render(<App />);

    // Login as Worker -> Supervisor and Admin sidebars must NOT exist
    fireEvent.click(await screen.findByTestId('demo-login-worker'));
    await waitFor(() => {
      expect(screen.getByTestId('stat-total-households').textContent).toBe('5');
    });
    expect(screen.queryByTestId('sidebar-sup_dashboard')).toBeNull();
    expect(screen.queryByTestId('sidebar-adm_users')).toBeNull();

    // Sign out and login as Supervisor -> sees Supervisor Dashboard, not Admin Users
    fireEvent.click(screen.getByTestId('desktop-signout-btn'));
    fireEvent.click(await screen.findByTestId('demo-login-supervisor'));
    expect(await screen.findByTestId('supervisor-dashboard')).toBeTruthy();
    expect(screen.queryByTestId('sidebar-adm_users')).toBeNull();

    // Sign out and login as Admin -> sees Admin Users & Risk Rules
    fireEvent.click(screen.getByTestId('desktop-signout-btn'));
    fireEvent.click(await screen.findByTestId('demo-login-admin'));
    expect(await screen.findByTestId('admin-users-panel')).toBeTruthy();
  });

  it('completes language selection, switching, voice query, correction flow, and reports', async () => {
    render(<App />);

    const taBtn = await screen.findByTestId('select-lang-ta');
    expect(taBtn.textContent).toContain('தமிழ்');
    expect(screen.getByTestId('select-lang-hi').textContent).toContain('हिन्दी');

    fireEvent.click(taBtn);
    expect(localStorage.getItem('asha_udhavi_lang')).toBe('ta');

    // Quick login as ASHA Worker
    fireEvent.click(await screen.findByTestId('demo-login-worker'));

    await waitFor(() => {
      expect(screen.getByTestId('stat-total-households').textContent).toBe('5');
    });
    expect(screen.getByTestId('stat-visits-completed').textContent).toBe('0');

    // Switch to Hindi and verify UI & localStorage update
    fireEvent.click(screen.getByTestId('toggle-language-btn'));
    expect(localStorage.getItem('asha_udhavi_lang')).toBe('hi');
    expect(screen.getByTestId('nav-overview').textContent).toBe('होम');

    // Voice Question: Pregnant women due this week
    fireEvent.click(screen.getByTestId('quick-q-pregnantDueThisWeek'));
    const answerCard = await screen.findByTestId('query-answer-card');
    expect(answerCard.textContent).toContain('Lakshmi');
    expect(answerCard.textContent).toContain('Kavitha');

    // Navigate to Voice Assistant & use tap fallback
    fireEvent.click(screen.getByTestId('nav-voice'));
    fireEvent.click(await screen.findByTestId('switch-tap-mode-btn'));

    fireEvent.click(screen.getByTestId('pick-household-hh-lakshmi'));
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    fireEvent.click(screen.getByTestId('bp-preset-150-100'));

    const confirmCard = await screen.findByTestId('confirmation-card');
    expect(confirmCard.textContent).toContain('150/100');

    // Reject confirmation -> no premature save
    fireEvent.click(screen.getByTestId('reject-correct-btn'));
    expect(await getAll(STORES.VISITS)).toHaveLength(0);

    // Correct BP to 120/80 -> Confirm -> Only corrected version saved
    fireEvent.click(await screen.findByTestId('correct-field-bp'));
    fireEvent.click(await screen.findByTestId('bp-preset-120-80'));

    const updatedConfirm = await screen.findByTestId('confirmation-card');
    expect(updatedConfirm.textContent).toContain('120/80');
    fireEvent.click(screen.getByTestId('confirm-save-btn'));

    await waitFor(async () => {
      const visits = await getAll(STORES.VISITS);
      expect(visits).toHaveLength(1);
      expect(visits[0].bp_systolic).toBe(120);
      expect(visits[0].bp_diastolic).toBe(80);
    });

    // Reports page reflects real IndexedDB count
    fireEvent.click(screen.getByTestId('nav-reports'));
    await waitFor(() => {
      expect(screen.getByTestId('report-month-visits').textContent).toBe('1');
      expect(screen.getByTestId('report-high-risk').textContent).toBe('0');
    });
  });

  it('Voice recognition of Lakshmi BP 150/100 creates High-Risk Referral and opens Call 108 modal', async () => {
    localStorage.setItem('asha_udhavi_lang', 'ta');
    setupMockSpeech({
      transcriptToEmit:
        'Lakshmi, eight months pregnant, BP 150 by 100, headache since morning, iron tablets not taken.',
    });

    render(<App />);
    fireEvent.click(await screen.findByTestId('demo-login-worker'));

    await waitFor(() => {
      expect(screen.getByTestId('stat-total-households').textContent).toBe('5');
    });

    fireEvent.click(screen.getByTestId('nav-voice'));
    fireEvent.click(await screen.findByTestId('record-mic-btn'));

    const confirmCard = await screen.findByTestId('confirmation-card');
    expect(confirmCard.textContent).toContain('Lakshmi');
    expect(confirmCard.textContent).toContain('150/100');

    fireEvent.click(screen.getByTestId('confirm-save-btn'));

    const modal = await screen.findByTestId('high-risk-modal');
    expect(modal.textContent).toContain('Lakshmi');
    expect(screen.getByTestId('call-108-btn').getAttribute('href')).toBe('tel:108');

    fireEvent.click(screen.getByTestId('acknowledge-alert-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('stat-high-risk').textContent).toBe('1');
    });

    // Referral was persisted in referrals store
    const refs = await getAll(STORES.REFERRALS);
    expect(refs).toHaveLength(1);
    expect(refs[0].status).toBe('new');
  });

  it('Microphone permission denied shows fallback interface cleanly', async () => {
    localStorage.setItem('asha_udhavi_lang', 'ta');
    setupMockSpeech({ errorToEmit: 'not-allowed' });

    render(<App />);
    fireEvent.click(await screen.findByTestId('demo-login-worker'));

    await waitFor(() => {
      expect(screen.getByTestId('stat-total-households').textContent).toBe('5');
    });

    fireEvent.click(screen.getByTestId('nav-voice'));
    fireEvent.click(await screen.findByTestId('record-mic-btn'));

    const errBanner = await screen.findByTestId('record-error-banner');
    expect(errBanner.textContent.length).toBeGreaterThan(10);
    expect(await screen.findByTestId('tap-fallback-card')).toBeTruthy();
  });
});
