// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PayoutShowcase } from '@/components/homepage/payout-showcase';

const amounts = [100, 200, 300, 400, 500];
function matchMotion(reduced: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() });
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('payout examples presentation', () => {
  it('hides the panel when sample size is insufficient', () => {
    matchMotion(false);
    render(<PayoutShowcase amountsCents={[100, 200]} />);
    expect(screen.queryByRole('heading', { name: 'Real withdrawal examples.' })).toBeNull();
  });
  it('cycles in a minute and manual pause prevents auto movement', () => {
    matchMotion(false);
    render(<PayoutShowcase amountsCents={amounts} />);
    expect(screen.getByText('$1.00')).toBeTruthy();
    act(() => vi.advanceTimersByTime(12_000));
    expect(screen.getByText('$2.00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('$2.00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next withdrawal example' }));
    expect(screen.getByText('$3.00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('$3.00')).toBeTruthy();
  });
  it('honors reduced motion yet retains manual movement', () => {
    matchMotion(true);
    render(<PayoutShowcase amountsCents={amounts} />);
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('$1.00')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next withdrawal example' }));
    expect(screen.getByText('$2.00')).toBeTruthy();
  });
});
