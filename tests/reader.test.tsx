import { act, createRef, StrictMode, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MRZReaderOptions } from 'web-mrz-reader';
import { MRZReader, type MRZReaderHandle, type MRZReaderProps } from '../src/MRZReader.js';

const { init } = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock('web-mrz-reader', () => ({ initMRZReader: init }));
const roi = { left: 0.05, top: 0.55, width: 0.9, height: 0.35 };
const result = { raw: 'synthetic MRZ', parsed: 'diagnostic' };
const readers: Array<{
  options: MRZReaderOptions;
  capture: ReturnType<typeof vi.fn>;
  startScanning: ReturnType<typeof vi.fn>;
  pauseScanning: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}> = [];
let root: Root;
let host: HTMLDivElement;
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeEach(() => {
  readers.length = 0;
  init.mockReset().mockImplementation((options: MRZReaderOptions) => {
    const video = document.createElement('video');
    (options.container as HTMLElement).appendChild(video);
    const reader = {
      options,
      capture: vi.fn(() => Promise.resolve()),
      startScanning: vi.fn(), pauseScanning: vi.fn(), reset: vi.fn(),
      stop: vi.fn(() => video.remove()),
    };
    readers.push(reader);
    return reader;
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
function render(props: MRZReaderProps = {}, ref = createRef<MRZReaderHandle>()) {
  act(() => root.render(<MRZReader {...props} ref={ref} />));
  return ref;
}

describe('React reader lifecycle', () => {
  it('keeps the camera and worker when results trigger parent re-renders', () => {
    function Parent() {
      const [count, setCount] = useState(0);
      return <><span>{count}</span><MRZReader autoScan scanRegion={{ ...roi }}
        onResult={() => setCount(value => value + 1)} /></>;
    }
    act(() => root.render(<Parent />));
    act(() => readers[0].options.onResult?.(result));
    act(() => readers[0].options.onResult?.(result));
    expect(host.querySelector('span')?.textContent).toBe('2');
    expect(init).toHaveBeenCalledTimes(1);
    expect(readers[0].stop).not.toHaveBeenCalled();
  });

  it('uses current callbacks without restarting for inline props or identical region values', () => {
    const oldResult = vi.fn(), nextResult = vi.fn(), nextError = vi.fn();
    render({ scanRegion: { ...roi }, onResult: oldResult });
    render({ scanRegion: { ...roi }, onResult: nextResult, onError: nextError, className: 'changed', style: { width: 640 } });
    act(() => { readers[0].options.onResult?.(result); readers[0].options.onError?.('camera failed'); });
    expect(init).toHaveBeenCalledTimes(1);
    expect(oldResult).not.toHaveBeenCalled();
    expect(nextResult).toHaveBeenCalledWith(result);
    expect(nextError).toHaveBeenCalledWith('camera failed');
    expect(host.firstElementChild?.className).toBe('changed');
  });

  it('reinitializes only when actual OCR configuration changes', () => {
    render({ scanRegion: roi, workerPath: '/one.js', scanIntervalMs: 100, timeoutMs: 5000 });
    render({ scanRegion: { ...roi, height: 0.3 }, workerPath: '/two.js', scanIntervalMs: 200, timeoutMs: 7000 });
    expect(init).toHaveBeenCalledTimes(2);
    expect(readers[0].stop).toHaveBeenCalledTimes(1);
    expect(readers[1].options).toMatchObject({ workerPath: '/two.js', scanIntervalMs: 200, timeoutMs: 7000, scanRegion: { ...roi, height: 0.3 } });
    expect(host.querySelectorAll('video')).toHaveLength(1);
  });

  it('toggles continuous scanning without recreating the worker', () => {
    render({ autoScan: true });
    render({ autoScan: false });
    render({ autoScan: true });
    expect(init).toHaveBeenCalledTimes(1);
    expect(readers[0].startScanning).toHaveBeenCalledTimes(2);
    expect(readers[0].pauseScanning).toHaveBeenCalledTimes(1);
    expect(readers[0].stop).not.toHaveBeenCalled();
  });

  it('supports delayed start, awaitable capture, pause/resume, and restart after stop', async () => {
    const ref = render({ autoStart: false });
    expect(init).not.toHaveBeenCalled();
    await expect(ref.current!.capture()).resolves.toBeUndefined();
    act(() => ref.current!.start());
    const pending = new Promise<void>(() => {});
    readers[0].capture.mockReturnValue(pending);
    expect(ref.current!.capture()).toBe(pending);
    act(() => { ref.current!.pauseScanning(); ref.current!.startScanning(); ref.current!.reset(); });
    expect(readers[0].pauseScanning).toHaveBeenCalledTimes(1);
    expect(readers[0].startScanning).toHaveBeenCalledTimes(1);
    expect(readers[0].reset).toHaveBeenCalledTimes(1);
    act(() => { ref.current!.stop(); ref.current!.stop(); ref.current!.start(); });
    expect(readers[0].stop).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledTimes(2);
  });

  it('can begin continuous scanning when autoStart is false', () => {
    const ref = render({ autoStart: false });
    act(() => ref.current!.startScanning());
    expect(init).toHaveBeenCalledTimes(1);
    expect(readers[0].startScanning).toHaveBeenCalledTimes(1);
  });

  it('releases resources when disabled and starts again when enabled', () => {
    render(); render({ autoStart: false });
    expect(readers[0].stop).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('video')).toHaveLength(0);
    render();
    expect(init).toHaveBeenCalledTimes(2);
  });

  it('cleans up Strict Mode mounts and ignores callbacks from disposed instances', () => {
    const onResult = vi.fn(), onError = vi.fn();
    act(() => root.render(<StrictMode><MRZReader onResult={onResult} onError={onError} /></StrictMode>));
    expect(init).toHaveBeenCalledTimes(2);
    expect(readers[0].stop).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('video')).toHaveLength(1);
    act(() => { readers[0].options.onResult?.(result); readers[0].options.onError?.('late error'); });
    expect(onResult).not.toHaveBeenCalled(); expect(onError).not.toHaveBeenCalled();
    act(() => root.render(null));
    expect(readers[1].stop).toHaveBeenCalledTimes(1);
    act(() => readers[1].options.onResult?.(result));
    expect(onResult).not.toHaveBeenCalled();
  });

  it('ignores old callbacks after an imperative stop and restart', () => {
    const onResult = vi.fn(), onError = vi.fn();
    const ref = render({ onResult, onError });
    act(() => { ref.current!.stop(); ref.current!.start(); });
    act(() => { readers[0].options.onResult?.(result); readers[0].options.onError?.('late'); readers[1].options.onResult?.(undefined); });
    expect(onResult).not.toHaveBeenCalled(); expect(onError).not.toHaveBeenCalled();
    act(() => readers[1].options.onResult?.(result));
    expect(onResult).toHaveBeenCalledTimes(1);
  });

  it('reports synchronous initialization failures and allows retry', () => {
    const onError = vi.fn();
    init.mockImplementationOnce(() => { throw new Error('Invalid scan region'); });
    const ref = render({ onError });
    expect(onError).toHaveBeenCalledWith('Invalid scan region');
    act(() => ref.current!.start());
    expect(readers).toHaveLength(1);
  });

  it('keeps independent readers isolated', () => {
    act(() => root.render(<><MRZReader key="one" /><MRZReader key="two" /></>));
    expect(readers[0].options.container).not.toBe(readers[1].options.container);
    act(() => root.render(<MRZReader key="two" />));
    expect(readers[0].stop).toHaveBeenCalledTimes(1);
    expect(readers[1].stop).not.toHaveBeenCalled();
  });

  it('renders on the server without starting the camera or OCR', () => {
    expect(renderToString(<MRZReader autoScan />)).toContain('<div');
    expect(init).not.toHaveBeenCalled();
  });
});
