# web-mrz-reader-react

React wrapper for [web-mrz-reader](https://www.npmjs.com/package/web-mrz-reader) — MRZ OCR component for React apps.

This guide matches wrapper 1.0.2. It supports React 18 and later; CI covers
React 18 and 19. Core `^2.0.4` is the declared peer range, and core 2.0.5 adds
the animated guide. The examples below select that version line explicitly.

## Install

```bash
npm install web-mrz-reader-react@^1.0.2 web-mrz-reader@^2.0.6 tesseract.js@^5.1.1
```

Install into an existing React app with `react` and `react-dom` 18 or later.
Use Node 24 for local development. Camera access requires HTTPS or localhost
and user permission. Tesseract.js must satisfy the core's `^5.1.1` peer range.

## Copy Static Assets

```bash
mkdir -p public/model public/tesseract
cp node_modules/web-mrz-reader/public/model/mrz.traineddata.gz public/model/
cp node_modules/web-mrz-reader/public/tesseract/* public/tesseract/
```

The wrapper does not ship OCR assets. Copy them from `web-mrz-reader` again
after upgrades, keeping the worker and all four `tesseract-core*.wasm.js` files
together. `corePath` is a directory and `langPath` contains `mrz.traineddata.gz`.

The URLs below assume deployment at `/`. For `/scanner/`, prefix all three
paths with `/scanner/`; Vite apps can use `import.meta.env.BASE_URL`. Check that
asset requests return files rather than your app's HTML fallback.

## Usage

```tsx
import { useRef } from 'react';
import { MRZReader, type MRZReaderHandle } from 'web-mrz-reader-react';

export default function App() {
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
| `drawBoundingBoxes` | `boolean` | `!scanning` | Request and draw recognized word boxes |
| `className` | `string` | — | CSS class on container |
| `style` | `CSSProperties` | — | Inline styles on container |

`scanRegion` values must be finite, with positive width/height and the entire
region inside the preview. `scanIntervalMs` must be finite and nonnegative;
`timeoutMs` must be between 1 and 2147483647. Invalid initialization settings
are reported through `onError` by the wrapper.

`onResult` receives `{ raw, parsed }`. `parsed` is a `MRZResult | string`; narrow
it before accessing fields. Continuous scanning emits only results whose check
digits pass and suppresses identical repeats until `reset()` or another valid
MRZ. Manual captures can report failed checks in `parsed.Validation` and append
a warning to `raw`. Names are not checksum-protected, and valid checks neither
authenticate a document nor prove that it is unexpired. See the
[core parsing guide](https://github.com/eringen/web-mrz-reader#standalone-parsing-no-camera).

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
reader; it resolves immediately while no reader exists. It returns
`Promise<void>` and delivers any result through `onResult`. With `autoStart={false}`,
setting `autoScan` alone does not create a reader. Call `startScanning()` to
initialize and read continuously.

After a fatal initialization error or timeout, call `stop()` before `start()`
or `startScanning()` to discard the stopped core instance and retry.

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

const text = [
  'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<',
  'L898902C36UTO7408122F1204159ZE184226B<<<<<10',
].join('\n');

const parsed = parseMrz(text);
if (typeof parsed === 'string') {
  console.error(parsed);
} else {
  console.log(parsed.Surname, parsed.Validation.isValid); // ERIKSSON, true
}
```

`isMRZ()` checks structure, not check digits. `extractMRZData()` searches complete
MRZ groups in OCR text and returns `undefined` when none match. For parsing
without React or the OCR runtime, import from `web-mrz-reader/parsers` directly.

## Local Development

```bash
nvm use
npm ci
npm run dev
```

Use Node 24 (`nvm use`). The development command copies the model and worker
assets into `public/`. The demo exercises continuous reads inside Strict Mode.

## Build

```bash
npm run build
```

`dist/` contains only the library and declarations. `npm run build:demo` builds
the standalone demo into `demo-dist/`; preview it with
`npm run preview -- --mode demo`. Neither demo assets nor OCR runtimes are
duplicated in the wrapper package.

Run `npm run typecheck` and `npm test` for lifecycle regressions. `npm pack` and
`npm publish` run these checks and a clean build automatically. CI tests React
18 and React 19. Requires `web-mrz-reader` 2.0.4 or later in the 2.x line; upgrade
to 2.0.5 for the animated guide.

`npm run check:package` also checks the packed artifact's SSR import, client
boundary, and public TypeScript declarations from a consumer project.

## Troubleshooting

- Camera errors: use HTTPS or localhost and allow access.
- Asset errors: check all three configured paths and recopy core assets after upgrades.
- No continuous results: fit all MRZ lines into the guide and improve focus/lighting;
  pause and capture manually to inspect failed checks.
- Repeated document missing: call `reset()` to clear duplicate suppression.
- Retry after a fatal error: call `stop()`, then `startScanning()` (or `start()`
  for manual capture with `autoScan={false}`).

## License

ISC; see [LICENSE](LICENSE).
