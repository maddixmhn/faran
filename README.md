# FaranLMS

**Autonomous University Digital Twin** · part of FARAN LAB

A university run by software agents, in your browser: 2,000 simulated students, 154 staff and every unit of the organisation chart working through a term. [X-RAY](https://github.com/maddixmhn/x-ray) watches and evaluates it.

**[Open FaranLMS](https://faranlms.vercel.app)** (admin / admin) · [Android app](https://github.com/maddixmhn/faranlms/releases/latest) · [فارسی](README.fa.md)

![The campus](docs/site-campus.jpg)

## What is inside

| Part | What it does |
|---|---|
| **Campus** | The faculties and the administration, with the questions of the students as they arrive |
| **Command room** | Starts a term, changes its speed and workload, shows desks under pressure |
| **Study and work** | Courses, groups, students, requests, late work and the agents behind them |
| **Evaluation** | The score of X-RAY, test runs, reviews and measurements |
| **University** | 17 pages: faculties, admissions, services and the chart with 30 units |
| **Live lab** | A workflow editor that opens and saves n8n files, the agents at work, a map of the services, and a small Linux. All of it runs in the browser, without Docker or an account |
| **Evidence** | Measurements and sources |

![A workflow after a run](docs/lab-workflow.jpg)

![The home lab](docs/lab-map.jpg)

## Install

One command starts FaranLMS and X-RAY together. It fetches what is missing, asks how to run (with or without Docker) and connects both.

**Windows** (PowerShell)

```powershell
irm https://faranlms.vercel.app/install.ps1 | iex
```

**macOS and Linux**

```bash
curl -fsSL https://faranlms.vercel.app/install.sh | bash
```

Add `-s -- --docker`, `--local` or `--stop` after `bash` to choose directly. Everything stays in the folder `FaranLMS` of your user.

## With real services

The seminar version connects Moodle, n8n and Paperclip in Docker:

```bash
python scripts/start.py
```

Requirements and ports are in the [guide in Persian](docs/QUICKSTART-FA.md) and the [operator guide](infra/workflow/README.md). The panels listen on `127.0.0.1` only. Never commit `infra/workflow/.env` or `infra/workflow/data/`.

## What is real and what is a sample

- Students, staff, grades and money are made up. Unit names follow the published chart of the institute.
- No model is called in the simulation, so it costs nothing to run.
- In the seminar report, 2,000 membership checks were matched to successful n8n runs in the author's test environment: [figures](docs/seminar-results.json).
- The login admin / admin is for the demonstration and protects nothing.

## Development

```bash
npm ci
npm test
BASE=http://localhost:8000 node tests/site-browser.cjs 1300   # every page, both languages
npm run android:sync && cd android && bash gradlew assembleRelease
```

| Folder | Content |
|---|---|
| `shell/` | Sidebar, login and design, shared with X-RAY |
| `campus/` | The simulation and the local server |
| `desk/` | Overview, study, work and evaluation |
| `infra/` | Docker files for Moodle, n8n and Paperclip |

Read more: [how the campus works](docs/CAMPUS.en.md) · [workflow architecture](docs/WORKFLOW-ARCHITECTURE.md) · [article](https://faranlms.vercel.app/docs/article.html) · [security](SECURITY.md)

## About

Course project for the Seminar, presented to Dr Saeed Shokrollahi by Mohammad Mehrani. [MIT licence](LICENSE); dependencies and outside services keep their own terms, see [NOTICE](NOTICE.md).

Synthetic simulation methodology: [measurement semantics and limitations](docs/SIMULATION-MEASUREMENTS.md).
