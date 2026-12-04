# web-mrz-reader-react

React wrapper for [web-mrz-reader](https://www.npmjs.com/package/web-mrz-reader) — MRZ OCR component for React apps.

## Install

```bash
npm install web-mrz-reader-react web-mrz-reader tesseract.js
```

## Copy Static Assets

```bash
mkdir -p public/model public/tesseract
cp node_modules/web-mrz-reader/public/model/mrz.traineddata.gz public/model/
cp node_modules/web-mrz-reader/public/tesseract/* public/tesseract/
```

## Usage

```tsx
import { useRef } from 'react';
import { MRZReader, type MRZReaderHandle } from 'web-mrz-reader-react';

function App() {
  const readerRef = useRef<MRZReaderHandle>(null);

  return (
    <>
      <MRZReader
        ref={readerRef}
        workerPath="/tesseract/worker.min.js"
        corePath="/tesseract/"
        langPath="/model/"
        autoScan
        scanRegion={{ left: 0.05, top: 0.55, width: 0.9, height: 0.35 }}
        onResult={(result) => {
          console.log('MRZ text:', result.raw);
          console.log('Parsed data:', result.parsed);
        }}
        onError={(error) => console.error(error)}
      />
      <button onClick={() => readerRef.current?.pauseScanning()}>Pause</button>
      <button onClick={() => readerRef.current?.startScanning()}>Resume</button>
    </>
  );
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `ref` | `Ref<MRZReaderHandle>` | — | Imperative handle for startup, capture, scanning, reset, and cleanup |
| `workerPath` | `string` | `/tesseract/worker.min.js` | Path to Tesseract worker |
| `corePath` | `string` | `/tesseract/` | Path to Tesseract WASM cores |
| `langPath` | `string` | `/model/` | Path to MRZ trained model |
| `onResult` | `(result) => void` | — | Called when MRZ is detected |
| `onError` | `(error: string) => void` | — | Called on camera or OCR errors |
| `autoStart` | `boolean` | `true` | Start camera on mount |
| `autoScan` | `boolean` | `false` | Read continuously; changing this pauses/resumes without restarting OCR |
| `scanRegion` | `ScanRegion` | Full preview | `{ left, top, width, height }` as fractions of the visible preview; shows an animated dotted guide |
| `scanIntervalMs` | `number` | `100` | Minimum interval between automatic reads; `0` permits maximum throughput |
| `timeoutMs` | `number` | `30000` | Timeout for OCR initialization and each capture |
| `drawBoundingBoxes` | `boolean` | `!autoScan` | Request and draw recognized word boxes |
| `className` | `string` | — | CSS class on container |
| `style` | `CSSProperties` | — | Inline styles on container |

## Imperative Handle

```tsx
const ref = useRef<MRZReaderHandle>(null);

ref.current?.start();         // start after autoStart={false}, or restart after stop()
await ref.current?.capture(); // capture a frame and await OCR
ref.current?.pauseScanning(); // pause continuous reads, keeping camera/worker ready
ref.current?.startScanning(); // initialize if needed and resume continuous reads
ref.current?.reset();         // clear overlays and duplicate-result suppression
ref.current?.stop();          // release camera and worker
```

`autoStart={false}` defers camera permission and worker creation until `start()`
or `startScanning()` is called. Unmounting always releases the reader. Toggling
`autoStart` to `false` also releases it. `capture()` does not implicitly start a
reader; it resolves immediately while no reader exists.

Normal re-renders, new callback functions, and equivalent `scanRegion` objects
keep the current worker. Changes to actual OCR settings recreate it. The latest
committed callbacks receive results, and callbacks from disposed readers are
ignored. React Strict Mode is supported.

With core 2.0.5 or later, the sweep follows continuous scanning and pauses with it. It uses a stationary
line for reduced-motion preferences and is never part of the OCR image.

For Next.js App Router, use the component from a client component (`'use client'`)
when supplying callbacks or refs. The published bundle preserves its client
boundary. Camera/worker initialization happens only after mounting in the browser.
For parsing in server components, import from `web-mrz-reader/parsers`.

## Standalone Parsing

Re-exported from `web-mrz-reader`:

```tsx
import { isMRZ, extractMRZData, parseMrz } from 'web-mrz-reader-react';

const parsed = parseMrz('P<GBRNEGUS<<JOHN...');
```

## Local Development

```bash
npm install
npm run dev
```

Use Node 24 (`nvm use`). The development command copies the model and worker
assets into `public/`. The demo exercises continuous reads inside Strict Mode.

## Build

```bash
npm run build
```

`dist/` contains only the library and declarations. `npm run build:demo` builds
the standalone demo into `demo-dist/`. Neither demo assets nor OCR runtimes are
duplicated in the wrapper package.

Run `npm run typecheck` and `npm test` for lifecycle regressions. `npm pack` and
`npm publish` run these checks and a clean build automatically. CI tests React
18 and React 19. Requires `web-mrz-reader` 2.0.4 or later in the 2.x line; upgrade
to 2.0.5 for the animated guide.

`npm run check:package` also checks the packed artifact's SSR import, client
boundary, and public TypeScript declarations from a consumer project.
