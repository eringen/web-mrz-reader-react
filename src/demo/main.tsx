import { useState, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { MRZReader, type MRZReaderHandle } from '../index.js';

function App() {
  const [raw, setRaw] = useState('');
  const [parsed, setParsed] = useState<unknown>(null);
  const [error, setError] = useState('');
  const readerRef = useRef<MRZReaderHandle>(null);

  const handleResult = useCallback((result: NonNullable<ReturnType<typeof import('web-mrz-reader').extractMRZData>>) => {
    setRaw(result.raw);
    setParsed(result.parsed);
    setError('');
  }, []);

  const handleError = useCallback((err: string) => {
    setError(err);
    setRaw('');
    setParsed(null);
  }, []);

  const handleCapture = () => {
    readerRef.current?.capture();
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', background: '#0a0a0a', color: '#e0e0e0', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1rem' }}>
      <h1>MRZ Reader (React)</h1>
      <MRZReader
        ref={readerRef}
        workerPath="/tesseract/worker.min.js"
        corePath="/tesseract/"
        langPath="/model/"
        onResult={handleResult}
        onError={handleError}
      />
      <button
        onClick={handleCapture}
        style={{ marginTop: '1.25rem', padding: '0.75rem 1.5rem', fontSize: '0.95rem', fontWeight: 500, color: '#fff', background: '#1a73e8', border: 'none', borderRadius: 6, cursor: 'pointer' }}
      >
        Capture &amp; Read MRZ
      </button>
      {raw && <pre style={{ marginTop: '1.25rem', fontFamily: 'monospace', fontSize: '0.85rem', lineHeight: 1.6, whiteSpace: 'pre-wrap', color: '#4ade80', maxWidth: 888, width: '100%' }}>{raw}</pre>}
      {parsed && <pre style={{ marginTop: '0.75rem', fontFamily: 'monospace', fontSize: '0.8rem', lineHeight: 1.5, whiteSpace: 'pre-wrap', color: '#94a3b8', maxWidth: 888, width: '100%' }}>{JSON.stringify(parsed, null, 2)}</pre>}
      {error && <p style={{ marginTop: '0.75rem', fontFamily: 'monospace', color: '#f87171' }}>{error}</p>}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
