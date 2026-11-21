# Third-party notices

What the published package depends on at run time, with each package's licence, as listed by `npm sbom --omit dev`. Written by `npm run notices`; regenerate it whenever a dependency changes.

| Package | Version | Licence |
|---|---|---|
| @anthropic-ai/sdk | 1.12.0 | Apache-2.0 |
| @babel/runtime | 7.29.15 | MIT |
| @napi-rs/canvas | 1.2.0 | MIT |
| @napi-rs/canvas-darwin-arm64 | 1.2.0 | MIT |
| @opentelemetry/api | 1.10.0 | Apache-2.0 |
| @pdf-lib/standard-fonts | 1.0.0 | MIT |
| @pdf-lib/upng | 1.0.1 | MIT |
| @stablelib/base64 | 1.0.1 | MIT |
| fast-sha256 | 1.3.0 | Unlicense |
| json-schema-to-ts | 3.1.1 | MIT |
| pako | 1.0.11 | (MIT AND Zlib) |
| pako | 2.2.0 | (MIT AND Zlib) |
| pdf-lib | 1.17.1 | MIT |
| pdfjs-dist | 6.5.438 | Apache-2.0 |
| pizzip | 3.3.0 | (MIT OR GPL-3.0) |
| standardwebhooks | 1.3.0 | MIT |
| ts-algebra | 2.0.0 | MIT |
| tslib | 1.14.1 | 0BSD |

Notes:

- `pizzip` is offered under MIT or GPL-3.0 at the user's choice. FormFill uses it under MIT.
- `@napi-rs/canvas` is an optional part of `pdfjs-dist`, installed for the machine's own system; FormFill does not call it.
- Each package's own licence text is in its folder under `node_modules` after an install.
