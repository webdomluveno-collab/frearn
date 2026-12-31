// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HeroTerminal } from '@/components/homepage/hero-terminal';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('cinematic homepage preview', () => {
  it('switches the preview without initiating any user or provider operation', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<HeroTerminal />);
    const tabs = screen.getByRole('group', {name:'Explore earning activities'});
    expect(screen.getByRole('button', {name:/Surveys/})).toHaveAttribute('aria-pressed','true');
    fireEvent.click(screen.getByRole('button', {name:/Games & offers/}));
    expect(screen.getByRole('button', {name:/Games & offers/})).toHaveAttribute('aria-pressed','true');
    expect(screen.getByText('A new way to spend a spare moment.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name:/Tasks/}));
    expect(screen.getByText('Choose a task that fits your day.')).toBeInTheDocument();
    expect(tabs.querySelectorAll('button')).toHaveLength(3);
    expect(fetch).not.toHaveBeenCalled();
  });
});
