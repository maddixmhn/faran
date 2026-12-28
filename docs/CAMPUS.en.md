# Campus: a university that really runs

[فارسی](CAMPUS.md)

One small program, no packages, Node.js 20 or newer. It has a simulated term and a real task queue.

- **Simulated term.** 50 to 5000 student agents, all 30 titles of the institute's published chart, six academic groups, group managers, programme leads and lecturers. An 18-week term with 2000 students takes under a second.
- **Real work.** A task queue, admin approval, buttons for the containers, and model answers when a model is connected.

Unit titles and programme names are published by the institute. Staff numbers, course lists and service times are assumptions. Every person is made up. The simulated agents follow a behaviour model; they are not language models.

## Run

`campus/campus.sh start | keys | tunnel | tailscale | stop`, or `campus\campus.ps1` on Windows.

Give the evaluator the address and the **monitor** key, which can only read. The **admin** key stays with you. The API is `/api/university`; the MCP server is `/mcp`.

## Does the evaluator find weak staff?

Each university hides six weak people. Over 30 random universities:

| Time | Found of 180 | Wrongly named |
|---|---:|---:|
| Week 2 | 19 | 1 |
| Week 4 | 138 | 4 |
| Week 8 | 177 | 1 |
| End of term | 180 | 4 |

With no weak people at all, two were wrongly named across 30 universities by week 8. This holds for this model only and says nothing about real staff.
