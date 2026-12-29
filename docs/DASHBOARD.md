# FaranLMS and X-RAY

Serve the repository root over static HTTP. The desk starts a synthetic term in memory. Reloading clears all marks and runs. The two local servers use the same default port. Start only one at a time.

## Using the desk

Open `desk/index.html` for English or `desk/index.html?fa` for Persian. The ARX mark leads to the control room. The four menus are Campus, Study, Activity and X-RAY. On a phone, open Menu first. Press / to search across campus. Escape closes the menu or returns from a finding.

The overview uses the “One living scene, few words” pattern. Each outer dot represents one synthetic student. Desk size reflects staffing, arcs show load and filled rings mark late desks. Labels show late counts. The selected desk takes priority, followed by the hovered desk and desks with the most late work. Labels move or disappear when space runs out. The layout is schematic. Motion rotates the view without advancing time. Pause stops rotation. Reduced motion starts paused. Advance one day changes the simulation.

Open Late from the overview or Activity. Choose a request to highlight its desk in X-RAY. Compare wait plus service with the deadline and check the desk's late share and load. A late request alone need not trigger a desk alert. Back restores the list, filter, sort and position. Units offers a keyboard route to desk findings. The dial shows the overall score. Bars show timeliness, correctness, flow and mood. The suggested desk is the first bottleneck in the evaluator's report.

Use Filter inside Units, Students, Agents or Events. The adjacent button sorts by late count, completed work or elapsed minutes. Press it again to reverse the order. In Runs, choose an example or expand Own cases to edit JSON. Each symbol shows a case result. The smaller mark records the human decision separately.

## بخش فارسی

در نمای کلی، هر نقطهٔ بیرونی یک دانشجوی نمونه است. دایره‌های توپر واحدهای دارای دیرکرد را نشان می‌دهند. «مکث» حرکت تصویر را متوقف می‌کند. «روز بعد» زمان شبیه‌سازی را جلو می‌برد. از «فعالیت» وارد «دیرکرد» شوید و درخواستی را انتخاب کنید. در نمای X-RAY زمان انتظار و خدمت را با سقف مجاز مقایسه کنید. «بازگشت» پالایش و ترتیب فهرست را حفظ می‌کند.

در بخش «اجراها» یک نمونه را انتخاب کنید یا «آزمون‌های من» را باز کنید. نظر شما جدا از نتیجهٔ محاسبه ثبت می‌شود. از «ابزارها» به آزمایشگاه داده و مدل صف بروید. دفتر تخصیص در مرورگر همین دستگاه می‌ماند.

## Coverage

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
| Data import, mapping, grouped metrics, distribution and capacity model | lab/ | Tools opens bilingual lab and capacity views generated from the pin. The desk wrappers load lab-view.mjs and lab-view.css before the pinned modules. The role catalog and assignment ledger use the original lab module and local storage |
| Model judge, agreement, remote monitoring and automatic semester jobs | run.mjs, room/connect.mjs and topology | Excluded. No external services, credentials or schedules |
| Planted staff validation | sim.mjs and evaluate.mjs check | Excluded. Only public measurements cross the boundary |
| Android updates, installation and native documents | original shells | Remain in original apps. Static desk has no native privileges |

Run `node scripts/sync-xray.mjs` to restore the pin from the sibling checkout. Review a new revision before changing the pin. Tests check the tracked digest manifest and compare bytes against Git when the sibling is present. The lab ledger persists separately from the temporary desk runs.

## Checks

From the repository root, run `node --test tests/*.test.mjs`. Server tests require loopback access. The desk tests compare both generated wrappers with the pinned sources and check map placement, navigation and localization.

With Playwright already available to Node and Chrome installed, run `node tests/desk-browser.cjs`. It routes browser requests to local files and writes screenshots under a new `.desk-shots-*` directory. Review both languages at 1300 and 390 pixels. Check label clearance, the selected desk, score bars, case marks and lab controls.
