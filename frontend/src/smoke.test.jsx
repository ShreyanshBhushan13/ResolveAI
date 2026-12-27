import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ResolveLogo from './components/ResolveLogo';
import { PriorityBadge, StatusBadge, CategoryBadge } from './components/Badges';
import { ToastProvider } from './context/ToastContext';
import AuthView from './components/AuthView';
import NewTicketDrawer from './components/NewTicketDrawer';
import TicketDetailDrawer from './components/TicketDetailDrawer';

describe('ResolveAI Frontend Smoke Tests', () => {
  it('renders ResolveLogo and status/priority/category badges', () => {
    const logoHtml = renderToStaticMarkup(<ResolveLogo />);
    expect(logoHtml).toContain('Resolve');

    const badgesHtml = renderToStaticMarkup(
      <div>
        <PriorityBadge priority="CRITICAL" />
        <StatusBadge status="OPEN" />
        <CategoryBadge category="NETWORK" />
      </div>
    );
    expect(badgesHtml).toContain('CRITICAL');
    expect(badgesHtml).toContain('OPEN');
    expect(badgesHtml).toContain('NETWORK');
  });

  it('renders AuthView sign-in screen', () => {
    const authHtml = renderToStaticMarkup(
      <ToastProvider>
        <AuthView onAuthSuccess={() => {}} />
      </ToastProvider>
    );
    expect(authHtml).toContain('Sign in to workspace');
    expect(authHtml).toContain('Sign In');
  });

  it('renders main ticket flow drawers (NewTicketDrawer and TicketDetailDrawer)', () => {
    const newDrawerHtml = renderToStaticMarkup(
      <ToastProvider>
        <NewTicketDrawer open={true} onClose={() => {}} onCreated={() => {}} />
      </ToastProvider>
    );
    expect(newDrawerHtml).toContain('Create Support Ticket');
    expect(newDrawerHtml).toContain('Draft with AI');

    const sampleTicket = {
      id: 101,
      title: 'VPN keeps dropping on Windows 11',
      description: 'WireGuard disconnects every 5 minutes.',
      status: 'OPEN',
      priority: 'HIGH',
      category: 'NETWORK',
      createdByName: 'Rohan Verma',
      assignedToName: 'Priya Sharma',
      createdAt: new Date().toISOString(),
      comments: [
        {
          id: 1,
          authorName: 'Priya Sharma',
          authorRole: 'AGENT',
          content: 'Please enable PersistentKeepalive = 25.',
          aiAssisted: true,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    const detailHtml = renderToStaticMarkup(
      <ToastProvider>
        <TicketDetailDrawer
          ticket={sampleTicket}
          user={{ id: 3, name: 'Rohan Verma', role: 'USER' }}
          onClose={() => {}}
          onUpdated={() => {}}
        />
      </ToastProvider>
    );
    expect(detailHtml).toContain('VPN keeps dropping on Windows 11');
    expect(detailHtml).toContain('This Solved My Issue');
    expect(detailHtml).toContain('Please enable PersistentKeepalive = 25.');
  });
});
