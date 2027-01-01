import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { run, read, connect, remove, SAMPLES, typeOf } from '../lab/flow.mjs'
import { probe } from '../lab/live.mjs'
import { createCampus } from '../campus/engine.mjs'
const c = createCampus()
const campus = { read: w => w === 'students' ? [{ student: 'a', course: 'ce-101', passed: [] }, { student: 'b', course: 'ce-201', passed: [] }] : w === 'agents' ? c.overview().agents : c.state.events.map(e => ({ status: e.status })),
  task: async (kind, { student, course, passed }) => { const t = c.submit({ kind, input: { student, course, passed } }); await c.step(); return { student, state: t.state, ...t.result } } }
const node = (kind, name, parameters = {}) => ({ id: name, name, type: typeOf(kind), typeVersion: 1, position: [0, 0], parameters })
test('enrolment asks the real engine and takes both ways', async () => {
  const r = await run(SAMPLES[0].flow, { campus })
  assert.equal(r.ok, true); const s = Object.fromEntries(r.steps.map(x => [x.name, x]))
  assert.deepEqual(s['Accepted?'].out, [1, 1]); assert.equal(s['Seat given'].data[0][0].mail, 'welcome'); assert.match(s['Why not'].data[0][0].reason, /prerequisite/)
})
test('every sample runs', async () => { for (const s of SAMPLES) assert.equal((await run(read(JSON.stringify(s.flow)), { campus })).ok, true, s.id) })
test('the saved n8n files open; the address of the old computer is refused, not faked', async () => {
  const dir = 'infra/workflow/workflows/'
  for (const f of readdirSync(dir)) { const w = read(readFileSync(dir + f, 'utf8')); assert.ok(w.nodes.length > 2); const r = await run(w, { campus }); assert.equal(r.ok, false); assert.match(r.steps.at(-1).error, /campus: and https/) }
})
test('code from a file never runs', async () => {
  const w = { name: 'x', nodes: [node('manualTrigger', 'S'), node('code', 'C', { jsCode: 'globalThis.hit = 1' })], connections: {} }
  connect(w, 'S', 0, 'C'); const r = await run(w, { campus }); assert.equal(r.ok, false); assert.match(r.steps[1].error, /no step "code"/); assert.equal(globalThis.hit, undefined)
})
test('no circles, no double lines, and a removed step leaves no line', () => {
  const w = { name: 'x', nodes: [node('manualTrigger', 'S'), node('set', 'A'), node('set', 'B')], connections: {} }
  assert.equal(connect(w, 'S', 0, 'A'), true); assert.equal(connect(w, 'S', 0, 'A'), false); assert.equal(connect(w, 'A', 0, 'B'), true); assert.equal(connect(w, 'B', 0, 'A'), false)
  remove(w, 'B'); assert.deepEqual(w.connections.A.main, [[]])
})
test('a step with two ways in runs once, with the items of both', async () => {
  const w = { name: 'x', nodes: [node('manualTrigger', 'S'), node('set', 'A', { field: 'v', value: 1 }), node('set', 'B', { field: 'v', value: 2 }), node('summarize', 'Z', { field: 'v' })], connections: {} }
  connect(w, 'S', 0, 'A'); connect(w, 'S', 0, 'B'); connect(w, 'A', 0, 'Z'); connect(w, 'B', 0, 'Z')
  const r = await run(w, { campus }); assert.equal(r.steps.filter(s => s.name === 'Z').length, 1); assert.equal(r.steps.at(-1).in, 2)
})
test('a broken file is refused', () => { for (const t of ['{}', '[]', '{"nodes":[]}', '{"nodes":[{"name":"a","type":"x"},{"name":"a","type":"x"}]}']) assert.throws(() => read(t)) })
test('a service check says no when nothing answers', async () => {
  assert.equal((await probe('x-ray', async () => { throw new Error('offline') })).up, false); assert.equal((await probe('site', async () => ({ ok: false }))).up, false)
  assert.equal((await probe('x-ray', async () => ({ type: 'opaque' }))).up, true); assert.equal(await probe('n8n'), null)
})
