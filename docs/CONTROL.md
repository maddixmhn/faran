# Local control room

Run node room.mjs and open http://127.0.0.1:4600. State lasts for the process. The Android bundle runs its own offline session while open. Midnight follows the server clock (device clock on Android). Set TZ for a container. A manual review advances one teaching day.

The December 29 local stars index lists HKUDS/DeepTutor (Apache-2.0) and THU-MAIC/OpenMAIC (MIT). Their learner feedback and classroom roles, and ai-town's ticking world, are design references only. No upstream runtime, model, code or orchestration dependency is imported. The existing campus seed and programme catalogue run locally with standard Node modules. The new view models one primary class per learner. Queues count unanswered student questions. Response time averages completed waits in simulated minutes.

Active: campus supplies the roster, api supplies archived evidence at /api/project-status, topology supplies the font, Android packages the same page. The old university portal (entry moved to portal.html), studio scripts, dashboard, topology viewer and privileged campus console remain for reference outside this server. Legacy launch scripts and compose stacks are separate demos.

## Watching the campus

Select a building, floor, classroom and student. A wheel step enters the place under the pointer. Escape returns one level. Full table offers the same path by keyboard. Professors appear beside their classes. Menu contains installation instructions and the Android releases link.

Each floor has four classroom windows. A window lights when a question is waiting or activity occurred in the last three simulated minutes. Each waiting question adds a figure at the building. Walking speed reflects completed replies per minute of waiting. The graph shows up to 30 observations at the selected location. Student grades cover the latest 365 teaching days, with details for the latest 30. A night advances the simulation even when automatic review is off.

The drawing uses Canvas 2D and the local tower asset. The project stars list and the local design guides informed the work. No drawing library or third-party source was added.

## Campus with Paperclip

Use Python 3.10+ and Docker Compose v2 with Linux containers on macOS, Windows or Linux. Run these commands from the repository root. Replace python with python3 or py if needed. The first build needs internet access to fetch the pinned Paperclip source and build dependencies.

- `python scripts/campus.py up` starts both services. The campus checks health but cannot send tasks.
- `python scripts/campus.py up --bridge` enables demo tasks. Open http://127.0.0.1:4600 and choose Menu → Create demo task in Paperclip. The menu shows the latest task state and newest comment. It refreshes every ten seconds. An unassigned task stays pending until someone responds. No model or agent is configured.
- Run `python scripts/campus.py up` again to disable writes. Stopping alone preserves the container configuration.
- `python scripts/campus.py stop` stops both and keeps the database.
- `python scripts/campus.py remove` removes both containers and the dedicated database volume only after you type yes. Images remain cached.

The footer reports the campus integration. Standalone Node and offline copies have no integration installed. A failed health check shows stopped, including during startup. Connected means the health endpoint answered, even when writes are off. Task errors appear separately. The campus remembers only the last issue ID until restart. Paperclip keeps the company and issues in its volume.

Use a trusted local machine. Paperclip uses local_trusted on loopback inside the campus network namespace. Only the campus port is published. The bridge sends a fixed seat-count exercise to Faran Campus Demo. It accepts no request body or caller-selected issue. Keep this volume synthetic. Do not expose it through a proxy. The older authenticated stack in compose.yaml has separate data and ports.

Run the manual **Campus and Paperclip** workflow on a fresh Linux runner. It checks the real issue through the campus and saves four browser screenshots before cleanup.
