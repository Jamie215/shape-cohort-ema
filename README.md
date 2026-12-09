# SHAPE Cohort EMA

A mobile-first web app for the SHAPE Cohort, a community-governed study of
2S/LGBTQIA+ adults living with arthritis in Canada. During 7-day "burst"
periods, participants answer three short check-ins a day about their
symptoms and daily experiences. The app runs **inside EmPOWER's portal**:
participants sign in to EmPOWER as usual, and their answers are stored by
EmPOWER, the study's existing data platform.

EMA stands for _ecological momentary assessment_: short questionnaires
answered several times a day, in normal life, so answers reflect the moment
rather than memory.

> **Status:** early development. The app runs on fictional test data. It is
> not yet connected to EmPOWER: their developer links sign-in, data storage
> and reminders when it is handed over (see
> [the integration guide](web/docs/INTEGRATION.md)).

## What is in this repository

| Folder         | What it holds                                                                          |
| -------------- | -------------------------------------------------------------------------------------- |
| [`web/`](web/) | The app (React, TypeScript), its tests, test configurations and the integration guide. |
| `.github/`     | Automatic checks that run on every push, and the pull request template.                |

## How the handover works

We follow the same approach as the 3D body map: we hand EmPOWER's developer
the code, and they connect it to their platform. Two things differ:

- **Data goes both ways.** The body map only sends one finished answer. This
  app also _reads_ from EmPOWER: who the participant is, their burst
  schedule, which check-ins are done, and their preferred times.
- **One seam, passed in at start-up.** EmPOWER writes one small object (an
  _adapter_) that answers the app's six requests, such as "get the study"
  and "save these answers", using their own API and sign-in. They pass it to
  `mountShapeEma`. They never edit or rebuild our code to do this.

Until then, we develop against **test configurations**: JSON files in
[`web/dev-config/`](web/dev-config/) that describe a fictional participant.
A stand-in adapter reads and writes them, so the whole app works end to end.
We assume our data format will mostly fit EmPOWER's; `pnpm validate-config`
checks any sample file of theirs against it and lists every difference.

## Tech stack

| Purpose       | Tool                                                            |
| ------------- | --------------------------------------------------------------- |
| Screens       | React 19 and TypeScript (JavaScript with type checking)         |
| Build         | Vite: a demo site, and one self-contained file for the handover |
| Tests         | Vitest with Testing Library; Playwright at phone screen sizes   |
| Code quality  | ESLint and Prettier, run in CI                                  |
| Tool versions | Node.js 24, pnpm 11.19                                          |

### Why this stack

The app was first built for iPhone and Android with React Native and Expo.
It now has to run inside EmPOWER's website, mostly on phones. We compared:

| Option                                | Verdict  | Main reason                                                                                                                                                |
| ------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React + TypeScript web app            | Chosen   | Keeps the tested schedule rules, data checks and screen logic. Real web pages work better with screen readers and phone browsers. Works in any portal.    |
| Keep Expo, publish its web version    | Rejected | EmPOWER could not copy it into their site without Expo's tools. It is larger and harder for their developer to read.                                      |
| Plain JavaScript, no build (body map) | Rejected | Would mean rewriting everything and losing type checking and tests.                                                                                        |

### Deliberately left out

- **Our own server and our own sign-in.** EmPOWER owns both.
- **Analytics and crash reporting.** Most such services send data outside
  Canada. Revisit only after Western's privacy review.

## Reminders

Reminders are planned as **web push**: notifications sent by EmPOWER's
server to the participant's browser. The browser side is ready in the app.
Three things to know:

1. On **iPhone**, web push only works after the participant adds EmPOWER's
   site to their Home Screen and opens it from there.
2. Push messages pass through Apple's, Google's or Mozilla's push services,
   which may be outside Canada. The message text is fixed and neutral
   ("You have a new check-in."), but this **needs the privacy review** before
   it is switched on.
3. EmPOWER has to send the pushes at each participant's times. A backup such
   as email or text message is worth discussing with them.

## Running the app on your computer

You need [Node.js 24](https://nodejs.org/) and pnpm 11.19.0.

```bash
npm install -g pnpm@11.19.0
```

```bash
cd web
```

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm dev
```

`pnpm dev` prints a local address. Open it in a browser and use your
browser's phone view, or open it on a phone on the same Wi-Fi. The bar at
the top switches between test configurations (for example an overnight
schedule, or a finished burst) and resets the test data.

The preview opens on **questionnaire-open**, which always has a check-in to
answer. Other configurations use fixed check-in times (8:00 AM, 1:00 PM and
8:00 PM). Each check-in closes 5 minutes before the next one opens, and the
third closes 2 hours after it opens, so late at night and early in the
morning they have nothing to answer. After you submit, press Reset to open a new
check-in.

## Preview site

During development, a copy of the demo runs on Cloudflare Pages, so the team
can try it on their own phones. It shows the same fictional test
configurations as `pnpm dev`. It never holds real participant data, and it
does not talk to EmPOWER.

Cloudflare builds the site from this repository every time a branch is
pushed. The main branch becomes the main address, and every other branch gets
its own preview address. The project's settings in Cloudflare are:

| Setting                | Value                      |
| ---------------------- | -------------------------- |
| Framework preset       | None                       |
| Root directory         | `web`                      |
| Build command          | `pnpm build`               |
| Build output directory | `dist`                     |
| Production branch      | `main`                     |
| Environment variables  | `NODE_VERSION` = `24`      |
|                        | `PNPM_VERSION` = `11.19.0` |

Set the environment variables for both Production and Preview.

Only invited people can open the site: Cloudflare Access asks for an email
address and sends a one-time code. The file `web/public/_headers` also asks
search engines not to list it.

## Checks

Run these from `web/` before opening a pull request. GitHub runs the same
checks automatically.

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
```

```bash
pnpm test:e2e
```

`test:e2e` builds the handover file and clicks through it at iPhone and
Android screen sizes in a real browser (Chromium).

## Privacy

This study involves health information and information about sexual
orientation and gender identity. Never put real participant data in this
repository, in test files, test configurations or screenshots. Use fictional
data only.
