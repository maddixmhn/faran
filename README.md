# FaranLMS

[Open the FaranLMS and X-RAY desk](desk/index.html)

[فارسی](README.fa.md) · [Live demo](https://faranlms.vercel.app) · [Presentation](https://faranlms.vercel.app/docs/presentation.html) · [Seminar report, PDF](https://faranlms.vercel.app/docs/faran-seminar.pdf) · [Android app](https://github.com/maddixmhn/faranlms/releases)

A Persian, right-to-left prototype of a virtual university where software agents carry out limited, defined teaching and operations tasks. It is a course project: a web dashboard, a command-line sample, container files and a research report. The documents it links to are in Persian.


## Local control room

Run `node room.mjs` and open http://127.0.0.1:4600. The English and Persian views share a synthetic roster. Midnight reviews start disabled. [Components and session lifetime](docs/CONTROL.md).

For the campus with Paperclip, run `python scripts/campus.py up`. [English guide](docs/CONTROL.md#campus-with-paperclip) · [فارسی](docs/QUICKSTART-FA.md). Task creation is off by default.

The instructions below describe the earlier demos.

## Live campus

![2000 student agents around the university's desks](docs/campus-live.png)

A whole term with 2000 student agents and every unit of the chart, in your browser: [open the control room](https://faranlms.vercel.app/campus/console.html) (admin / admin). Run it on your own computer and let [X-RAY](https://github.com/maddixmhn/x-ray) evaluate it: [how it works](docs/CAMPUS.en.md).

## What is real and what is a sample

- The dashboard runs a sample workflow with made-up data. Its numbers are part of the scenario, not operating figures.
- No model is called, so the sample costs nothing to run.
- It does not scan anything, read a learning system, or change mail, grades, enrolment or payments.
- Run history stays in the browser (`localStorage`) and is not shared between devices.
- The sample agents are simulated roles. They do not imitate the real people named in the course details.

In the seminar report, 2,000 membership checks were matched to successful n8n run ids in the author's test environment: [figures](docs/seminar-results.json).

## Quick start

With Docker running:

```bash
python scripts/start.py
```

This starts both sites with local n8n, Paperclip and Moodle samples. Requirements and ports: [guide in Persian](docs/QUICKSTART-FA.md). The panels listen on `127.0.0.1` only: the university on port 8000, the evaluator on 8001.

Dashboard alone:

```bash
python -m http.server 8000
```

Command line (Python 3.10 or newer):

```bash
python faran.py seed      # make the repeatable sample data
python faran.py run       # run the sample workflow
python faran.py status    # print the summary
```

## Android

The signed APK and its SHA-256 are in [Releases](https://github.com/maddixmhn/faranlms/releases). It needs Android 7.0 or newer. To build an unsigned one you need Node.js 22, JDK 21 and Android SDK 36:

```bash
npm ci
npm run android:sync
cd android
bash gradlew assembleRelease
```

## Files

```text
faran.py               command-line sample and local state
index.html, app.js     the dashboard, an installable web app
android/               Capacitor shell for Android
docs/                  plan, research, article and phase status
infra/workflow/        Compose files, n8n sample and operator guide
```

Read more: [design article](docs/ARTICLE.md) · [workflow architecture](docs/WORKFLOW-ARCHITECTURE.md) · [delivery status](docs/DELIVERY-STATUS.md) · [operator guide](infra/workflow/README.md). Never commit `infra/workflow/.env` or `infra/workflow/data/`.

## Course details

Seminar, presented to Dr Saeed Shokrollahi. Student: Mohammad Mehrani. Companion project: [Dr Soleimani Evaluator](https://github.com/maddixmhn/dr-soleimani-evaluator).

## Licence

[MIT](LICENSE). Dependencies and outside services keep their own terms.
