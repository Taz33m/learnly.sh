// Replay normalized repository searches from blind trials. Search results change over time.
// Run with Node 20+ and an authenticated GitHub CLI. No repository writes.
import { execFileSync } from 'node:child_process'

const target = 'Taz33m/learnly.sh'
const groups = {
  spoken: [
    'claude code whiteboard tutor in:name,description,readme',
    '"claude code" whiteboard',
    '"claude code" whiteboard "lecture slides" tutor in:name,description,readme',
    '"claude code" whiteboard tutor voice skill in:name,description,readme',
    '"claude code" "whiteboard" "tutor" voice skill in:name,description,readme',
    '"claude code" whiteboard in:name,description',
  ],
  exam: [
    '"mock exam" "codex" skill study',
    '"timed" exam "skill" codex in:readme study "graph" "retest"',
    '"mock exams" "codex" "handwritten" in:readme skill',
    '"codex" "exam" "draw" "spaced repetition" "SKILL.md" in:readme -awesome',
    '"codex" "mock exam" "graph" in:readme -awesome skill',
    'exam quiz study skill codex',
  ],
  controls: [
    'claude code tutor slides', 'claude code tutor diagram', 'tutor sketch feedback',
    'codex skill exam graph', 'ai tutor skill whiteboard', 'study skill timed exam',
  ],
}
function github(path, fields) {
  const args = ['api', '--hostname', 'github.com', '--method', 'GET', path, '--jq', fields]
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 30000 }))
}

const run = {
  started: new Date().toISOString(),
  revision: github('repos/' + target + '/commits/main', '.sha | tojson'),
  metadata: github('repos/' + target, '{description, topics}'),
  results: [],
}
for (const [group, queries] of Object.entries(groups)) {
  for (const query of queries) {
    const params = new URLSearchParams({ q: query + ' is:public', per_page: group === 'controls' ? 100 : 10 })
    const { total, partial, names } = github('search/repositories?' + params,
      '{total: .total_count, partial: .incomplete_results, names: [.items[].full_name]}')
    if (partial || names.length !== Math.min(total, Number(params.get('per_page')))) throw new Error('Incomplete search for ' + query)
    const rank = names.indexOf(target) + 1 || null
    run.results.push({ group, query, total, checked: names.length, rank, firstTen: names.slice(0, 10) })
    console.error(group, rank || '-', total, query)
  }
}
console.log(JSON.stringify({ ...run, finished: new Date().toISOString() }, null, 2))
