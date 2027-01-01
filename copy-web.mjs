import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
const web = new URL('./www/', import.meta.url);
await rm(web, { recursive: true, force: true });
await mkdir(web, { recursive: true });
await cp(new URL('./desk/',import.meta.url),new URL('desk/',web),{recursive:true})
const files = ['campus/administration.mjs','campus/engine.mjs','tower.svg','film.mjs','room.css', 'view.mjs', 'updates.mjs', 'campus/room.mjs', 'index.html', 'login.html', 'gate.js','shell/shell.js', 'shell/shell.css', 'shell/menu.js', 'report/index.html', 'start/index.html', 'start/apps.html', 'start/update.mjs', 'faranlms.cmd', 'app.js', 'sw.js', 'manifest.webmanifest', 'icon.svg'];
files.push('campus/console.html', 'campus/console.css', 'campus/console.mjs', 'campus/scene.mjs', 'campus/sim.mjs', 'campus/university.mjs', 'topology/brand/Vazirmatn.woff2');
files.push(
  'docs/AGENT-SKILLS-CATALOG.md',
  'docs/ARTICLE.md',
  'docs/CLOUDFLARE-AND-AGENT-RESEARCH.md',
  'docs/DELIVERY-STATUS.md',
  'docs/LMS-LOCAL.md',
  'docs/PROJECT-PLAN.md',
  'docs/QUICKSTART-FA.md',
  'docs/RESEARCH.md',
  'docs/ROADMAP.md',
  'docs/SEMINAR-MANUSCRIPT.md',
  'docs/WORKFLOW-ARCHITECTURE.md',
  'docs/WORKFLOW-ROADMAP.md',
  'docs/article.html',
  'docs/project-status.json',
  'docs/presentation.html',
  'docs/presentation.css',
  'docs/seminar-presentation.pdf',
  'docs/verified-evaluation-lab.jpg',
  'docs/verified-organization.jpg',
  'docs/homelable-infrastructure.jpg',
  'docs/code-graph.json',
  'docs/docker-desktop.jpg',
  'docs/execution-evidence.json',
  'docs/execution-evidence.png',
  'docs/faculty-home.png',
  'docs/faculty-semester.png',
  'docs/faran-seminar.pdf',
  'docs/lab-agents-fa.jpg',
  'docs/lab-services-fa.jpg',
  'docs/lab-workflow-fa.jpg',
  'docs/n8n-execution-19.jpg',
  'docs/paperclip-console.png',
  'docs/registration-trace.json',
  'docs/semester-web.html',
  'docs/semester-web.json',
  'docs/semester-workflow.svg',
  'docs/seminar-results.json',
  'docs/seminar.html',
  'docs/service-graph.svg'
);
for (const file of files) {
  const target = new URL(file, web);
  await mkdir(new URL('.', target), { recursive: true });
  if (file.endsWith('.html')) {
    const content = await readFile(new URL(file, import.meta.url), 'utf8');
    const adapter = '<script src="/android-documents.js" defer></script>';
    await writeFile(target, content.includes('</body>') ? content.replace('</body>', adapter + '</body>') : content + adapter);
  } else {
    await cp(new URL(file, import.meta.url), target);
  }
}
await cp(new URL('./android-documents.js', import.meta.url), new URL('android-documents.js', web));
await cp(new URL('./lab/', import.meta.url), new URL('lab/', web), { recursive: true });
await cp(new URL('./university/', import.meta.url), new URL('university/', web), { recursive: true });
await cp(new URL('./topology/', import.meta.url), new URL('topology/', web), { recursive: true });
console.log('Android web assets synced.');
