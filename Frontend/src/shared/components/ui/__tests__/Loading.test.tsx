// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { LoadingGate } from '../LoadingGate';
import { LoadingScreen } from '../LoadingScreen';

const hosts: HTMLElement[] = [];

function mount(node: ReactNode): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  hosts.push(host);
  act(() => {
    createRoot(host).render(node);
  });
  return host;
}

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

/** Visible text = anything a sighted user could read inside the loader. */
function visibleText(root: HTMLElement): string {
  return (root.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('LoadingScreen', () => {
  it('renders the radar stage inside the full-screen frame', () => {
    const host = mount(<LoadingScreen />);
    expect(host.querySelector('.ld-screen')).not.toBeNull();
    expect(host.querySelector('.ld-atmos')).not.toBeNull();
    expect(host.querySelector('.ld-stage')).not.toBeNull();
expect(host.querySelector('svg.ld-art')).not.toBeNull();
  });

  it('renders the core illustration layers from the design', () => {
    const host = mount(<LoadingScreen />);
    // range rings, crosshairs, sweep cone, sonar waves
    expect(host.querySelectorAll('.ld-radar__ring')).toHaveLength(4);
    expect(host.querySelectorAll('.ld-radar__cross')).toHaveLength(4);
    expect(host.querySelector('.ld-radar__sweep')).not.toBeNull();
    expect(host.querySelectorAll('.ld-radar__wave')).toHaveLength(3);
    // flight track + contrail, centre station, eight telemetry beacons
    expect(host.querySelector('.ld-art__contrail')).not.toBeNull();
    expect(host.querySelectorAll('.ld-art__ping')).toHaveLength(8);
    expect(host.querySelector('.ld-art__core')).not.toBeNull();
    expect(host.querySelector('.ld-art__core-pulse')).not.toBeNull();
    // orbiting jet
    expect(host.querySelector('.ld-art__craft')).not.toBeNull();
    // the design carries no progress indicator
    expect(host.querySelector('.ld-meter')).toBeNull();
  });

  it('flies the jet on the orbital spinner, parked on the track', () => {
    const host = mount(<LoadingScreen />);
    const craft = host.querySelector('.ld-art__craft') as SVGElement;
    expect(craft).not.toBeNull();
    // The spinner rotates the craft around the radar centre; the nested
    // group places it at the top of the flight track.
    expect(craft.closest('.ld-art__spin--fast')).not.toBeNull();
    const seat = craft.parentElement?.parentElement;
    expect(seat?.getAttribute('transform')).toBe('translate(270 75)');
  });

  it('points every gradient/filter reference at a defs node that exists', () => {
    const host = mount(<LoadingScreen />);
    const refs: string[] = [];
    for (const node of Array.from(host.querySelectorAll('*'))) {
      for (const attr of ['fill', 'stroke', 'filter']) {
        const value = node.getAttribute(attr) ?? '';
        const m = /^url\(#(.+)\)$/.exec(value);
        if (m) refs.push(m[1]);
      }
    }
    expect(refs.length).toBeGreaterThan(0);
    for (const id of refs) expect(host.querySelector(`#${id}`)).not.toBeNull();
  });

  it('contains no visible text', () => {
    const host = mount(<LoadingScreen />);
    expect(visibleText(host)).toBe('');
  });

  it('renders no text-bearing elements at all', () => {
    const host = mount(<LoadingScreen />);
    // Guards against a label/caption/percentage being added later.
    expect(
      host.querySelectorAll('text, tspan, p, h1, h2, h3, h4, span:not([class])'),
    ).toHaveLength(0);
  });

  it('is decorative for assistive technology and not focusable', () => {
    const host = mount(<LoadingScreen />);
    // The whole region is hidden from assistive tech; the SVG is
    // explicitly non-focusable so it never enters the tab order.
    expect(host.querySelector('.ld-screen')?.getAttribute('aria-hidden')).toBe('true');
    const svg = host.querySelector('svg') as SVGSVGElement;
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(host.querySelector('[tabindex]')).toBeNull();
  });
});

describe('LoadingGate', () => {
  it('renders the stage without the full-screen atmosphere', () => {
    const host = mount(<LoadingGate />);
    const gate = host.querySelector('.ld-gate') as HTMLElement;
    expect(gate).not.toBeNull();
    expect(gate.className).toBe('ld-gate');
    expect(gate.querySelector('.ld-stage')).not.toBeNull();
    // The fixed, viewport-covering atmosphere must not leak inline.
    expect(gate.querySelector('.ld-atmos')).toBeNull();
  });

  it('appends a caller class so existing layout boxes still apply', () => {
    const host = mount(<LoadingGate className="card ep-center" />);
    const gate = host.querySelector('.ld-gate') as HTMLElement;
    expect(gate.classList.contains('ld-gate')).toBe(true);
    expect(gate.classList.contains('card')).toBe(true);
    expect(gate.classList.contains('ep-center')).toBe(true);
  });

  it('contains no visible text', () => {
    const host = mount(<LoadingGate className="sa-loading" />);
    expect(visibleText(host)).toBe('');
  });

  it('gives every loader instance unique defs ids', () => {
    const host = mount(
      <>
        <LoadingScreen />
        <LoadingGate />
      </>,
    );
    const ids = Array.from(
      host.querySelectorAll('linearGradient, radialGradient, filter'),
    ).map((n) => n.getAttribute('id'));
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => !!id)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});