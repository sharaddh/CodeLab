# CodeLab — LeetCode Revision Lab

A local-first problem-solving and revision workspace for practicing coding interview problems. CodeLab combines a searchable problem catalogue with visual algorithm walkthroughs, a Monaco-based editor, progress tracking and a companion service for running code locally.

**Hosted application:** [leetcode-revision-lab.onrender.com](https://leetcode-revision-lab.onrender.com)  
Deployment availability and the separately hosted code runner may vary.

## Features

- Browse and filter the bundled problem catalogue by difficulty, topic and company.
- Open problem workspaces with descriptions, examples and editorial details where available.
- Follow visual walkthroughs for common patterns and data structures.
- Write and edit Java, Python and C++ in the Monaco editor.
- Run code and inspect output through the local companion service.
- Trace Python execution for supported visual debugging workflows.
- Save notes, code, favorites, attempts and revision status in browser local storage.

## Tech stack

| Area | Technologies |
| --- | --- |
| Application | Next.js 16, React 19, TypeScript |
| Styling and interaction | Tailwind CSS 4, Framer Motion, Lucide |
| Editor | Monaco Editor |
| State | Zustand, browser local storage |
| Code runner | Node.js companion service, Python, Java and C++ toolchains |
| Data | Bundled JSON problem, company, detail and solution datasets |

## Requirements

- Node.js **20.9 or newer**
- npm
- For code execution: Python 3, a JDK with `javac`, and a C++ compiler providing `g++`
- A desktop browser for the full editor and visualization experience

## Run the application

### 1. Install dependencies

From the repository root:

```bash
npm install
```

### 2. Start the Next.js app

In terminal 1:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Start the local code runner

In terminal 2, from the repository root:

```bash
npm run companion
```

The companion service listens on `http://localhost:3001` by default. The frontend uses this address unless `NEXT_PUBLIC_COMPANION_URL` is set.

The companion service exposes local execution and trace endpoints. It requires the language runtimes you want to use to be installed on the same machine.

## Useful commands

```bash
npm run dev        # Next.js development server
npm run companion  # local code execution / trace service
npm test           # Node test suite for scripts
npm run typecheck  # TypeScript checks
npm run build      # production build
npm start          # start a previously built Next.js app
```

For the bundled production-style local setup, run `npm run build` and then `npm run local`. That script starts the web app on loopback port 3214 and the companion service on port 3001.

## Data and persistence

Problem data is bundled in the repository under `data/` (problems, details, companies and curated solutions). Personal progress, notes, code, favorites and attempts are stored in the browser's local storage; they are not synced to an account or database by the current store implementation.

## Security note

The companion service launches local compiler/interpreter processes. It is intended for local development on a trusted machine and is **not a hardened multi-tenant sandbox**. Do not expose it directly to the public internet or use it to execute untrusted code on a machine containing sensitive data.

## Project status

CodeLab is an actively evolving personal revision workspace. External metadata or hosted deployment behavior can change independently of the bundled dataset.
