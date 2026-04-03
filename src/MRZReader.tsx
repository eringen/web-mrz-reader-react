import { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { initMRZReader, type MRZReaderInstance, type MRZReaderOptions } from 'web-mrz-reader';

export interface MRZReaderProps extends Omit<MRZReaderOptions, 'container' | 'onResult'> {
  className?: string;
  style?: React.CSSProperties;
  onResult?: (result: NonNullable<ReturnType<typeof import('web-mrz-reader').extractMRZData>>) => void;
  onError?: (error: string) => void;
  autoStart?: boolean;
}

export interface MRZReaderHandle {
  capture: () => void;
  reset: () => void;
  stop: () => void;
}

export const MRZReader = forwardRef<MRZReaderHandle, MRZReaderProps>(
  ({ className, style, onResult, onError, autoStart = true, ...rest }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const instanceRef = useRef<MRZReaderInstance | null>(null);

    useImperativeHandle(ref, () => ({
      capture: () => instanceRef.current?.capture(),
      reset: () => instanceRef.current?.reset(),
      stop: () => instanceRef.current?.stop(),
    }), []);

    const init = useCallback(() => {
      if (!containerRef.current || instanceRef.current) return;
      instanceRef.current = initMRZReader({
        container: containerRef.current,
        onResult: (result) => {
          if (result) onResult?.(result);
        },
        onError,
        ...rest,
      });
    }, [onResult, onError, rest]);

    useEffect(() => {
      if (autoStart) init();
      return () => {
        instanceRef.current?.stop();
        instanceRef.current = null;
      };
    }, [autoStart, init]);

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
