import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ResolveLogo from './components/ResolveLogo';
import { PriorityBadge, StatusBadge, CategoryBadge } from './components/Badges';
import { ToastProvider } from './context/ToastContext';
import AuthView from './components/AuthView';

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
});
