import { useRef, useEffect, useCallback, forwardRef, useImperativeHandle, type CSSProperties } from 'react';
import { initMRZReader, type MRZReaderInstance, type MRZReaderOptions } from 'web-mrz-reader';

export interface MRZReaderProps extends Omit<MRZReaderOptions, 'container' | 'onResult'> {
  className?: string;
  style?: CSSProperties;
  onResult?: (result: NonNullable<ReturnType<typeof import('web-mrz-reader').extractMRZData>>) => void;
  onError?: (error: string) => void;
  autoStart?: boolean;
}

export interface MRZReaderHandle extends MRZReaderInstance {
  /** Initialize the camera and OCR worker, including after stop(). */
  start: () => void;
}

export const MRZReader = forwardRef<MRZReaderHandle, MRZReaderProps>(
  ({ className, style, onResult, onError, autoStart = true, autoScan = false,
    workerPath, corePath, langPath, scanRegion, scanIntervalMs, timeoutMs, drawBoundingBoxes }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const instanceRef = useRef<MRZReaderInstance | null>(null);
    const generationRef = useRef(0);
    const callbacksRef = useRef({ onResult, onError });
    const autoScanRef = useRef(autoScan);
    const hasScanRegion = scanRegion !== undefined;
    const { left, top, width, height } = scanRegion ?? { left: 0, top: 0, width: 1, height: 1 };

    // Only committed callbacks reach the reader; inline functions do not restart OCR.
    useEffect(() => {
      callbacksRef.current = { onResult, onError };
      autoScanRef.current = autoScan;
    }, [onResult, onError, autoScan]);

    const stop = useCallback(() => {
      generationRef.current++;
      const instance = instanceRef.current;
      instanceRef.current = null;
      instance?.stop();
    }, []);

    const start = useCallback(() => {
      if (!containerRef.current || instanceRef.current) return;
      const generation = ++generationRef.current;
      try {
        instanceRef.current = initMRZReader({
          container: containerRef.current,
          workerPath, corePath, langPath, scanIntervalMs, timeoutMs, drawBoundingBoxes,
          scanRegion: hasScanRegion ? { left, top, width, height } : undefined,
          autoScan: autoScanRef.current,
          onResult: (result) => {
            if (generation === generationRef.current && result) callbacksRef.current.onResult?.(result);
          },
          onError: (error) => {
            if (generation === generationRef.current) callbacksRef.current.onError?.(error);
          },
        });
      } catch (error) {
        callbacksRef.current.onError?.(error instanceof Error ? error.message : String(error));
      }
    }, [workerPath, corePath, langPath, scanIntervalMs, timeoutMs, drawBoundingBoxes,
      hasScanRegion, left, top, width, height]);

    useImperativeHandle(ref, () => ({
      start,
      capture: () => instanceRef.current?.capture() ?? Promise.resolve(),
      startScanning: () => { start(); instanceRef.current?.startScanning(); },
      pauseScanning: () => instanceRef.current?.pauseScanning(),
      reset: () => instanceRef.current?.reset(),
      stop,
    }), [start, stop]);

    useEffect(() => {
      if (autoStart) start();
      return stop;
    }, [autoStart, start, stop]);

    // Toggling continuous reads keeps the initialized camera and worker warm.
    useEffect(() => {
      if (autoScan) instanceRef.current?.startScanning();
      else instanceRef.current?.pauseScanning();
    }, [autoScan]);

    return (
      <div
        ref={containerRef}
        className={className}
        style={{ width: '100%', maxWidth: 888, ...style }}
      />
    );
  }
);

MRZReader.displayName = 'MRZReader';
