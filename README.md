# Roster Assistant

Desktop application for ingesting sports league roster files (CSV, Excel, PDF) and normalizing them into SNAP format for photo day events.

Built with Electron + React + Vite + Tailwind CSS.

## Setup

```bash
cd roster-assistant
npm install
```

### Rebuilding native modules for Electron

`better-sqlite3` is a native Node module and must be rebuilt for Electron's version of Node:

```bash
npx electron-rebuild
```

## Development

```bash
npm run dev
```

This starts the Vite dev server and launches Electron concurrently. The app will open once the dev server is ready.

## Project Structure

```
roster-assistant/
├── electron/
│   ├── main.js            # Electron main process
│   ├── preload.js         # Context bridge / IPC exposure
│   └── modules/
│       ├── settings.js    # SQLite settings persistence
│       └── fileParser.js  # CSV / Excel / PDF parsing
├── src/
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── SettingsDrawer.jsx
│   │   ├── DropZone.jsx
│   │   ├── FileList.jsx
│   │   └── RawPreview.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
├── vite.config.js
└── index.html
```

## Tech Stack

- **Electron** - Desktop shell
- **React 19** - UI framework
- **Vite** - Build tooling
- **Tailwind CSS v4** - Styling
- **better-sqlite3** - Settings persistence
- **papaparse** - CSV parsing
- **xlsx** - Excel parsing
- **pdf-parse** - PDF text extraction
- **@anthropic-ai/sdk** - Installed for Phase 2 AI features
