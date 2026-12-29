# FaranLMS and X-RAY

Serve the repository root over static HTTP. The desk starts a synthetic term in memory. Reloading clears all marks and runs. The two local servers use the same default port. Start only one at a time.

| Feature | Original location | Desk destination or limit |
|---|---|---|
| Campus map, term, time, workload, queues | campus/sim.mjs and scene.mjs | Overview, advance a day, select a desk |
| Units, staff, activity and load | campus/university.mjs and sim.mjs | Units and Agents |
| Groups, courses, enrolments, student progress | campus/sim.mjs | Groups, Courses and Students |
| Requests, deadlines, failures and event history | campus/sim.mjs | Requests, Late and Events. Select a request for its desk finding |
| Pressure, staffing, pause, hire, term settings | campus/console.html | Tools links to original simulator |
| Registration, timetable, appeals, approvals, service, answers and roles | campus/engine.mjs and server.mjs | Console. Protected mutations require local server |
| Department tree, teaching plans, grades, daily review | campus/room.mjs, room.mjs and film.mjs | Tools links to control room. Reviews runs a separate local day. Scheduling stays off |
| Workflow, history, exports, course documents and project evidence | dashboard.html, portal.html, docs | Tools links and archived status |
| CLI, server scripts, API, MCP | faran.py, campus scripts and server.mjs | Tools shows commands and endpoints. Static files cannot launch processes |
| Score, flow, timeliness, errors, morale, staffing and peer outliers | room/evaluate.mjs | X-RAY overview and request detail |
| Event quality and repeated tasks | core.mjs | X-RAY report |
| Inspect and promptfoo JSON, arithmetic agents, assertions | run.mjs | Runs, paste cases or load examples |
| Regression comparison, human grading, review and export | desk.mjs and run.mjs | Runs compares consecutive runs of the same suite. Reports download JSON |
| Data import, mapping, grouped metrics, distribution and capacity model | lab/ | Tools opens Persian lab and capacity views generated from the pin. The role catalog and assignment ledger use the original lab module and local storage |
| Model judge, agreement, remote monitoring and automatic semester jobs | run.mjs, room/connect.mjs and topology | Excluded. No external services, credentials or schedules |
| Planted staff validation | sim.mjs and evaluate.mjs check | Excluded. Only public measurements cross the boundary |
| Android updates, installation and native documents | original shells | Remain in original apps. Static desk has no native privileges |

Run node scripts/sync-xray.mjs to restore the pin from the sibling checkout. Review a new revision before changing the pin. Tests check the tracked digest manifest and compare bytes against Git when the sibling is present. The lab ledger persists separately from the temporary desk runs.
