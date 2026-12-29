// Public GETs only. Requires Node 20+ and gh. Redirect stdout to save a new run.
import { execFileSync } from 'node:child_process'

const repo = 'Taz33m/learnly.sh'
const slug = repo.toLowerCase() + '/learnly'
const githubTerms = [
  'ai tutor skill', 'whiteboard tutor', 'syllabus tutor', 'textbook tutor',
  'quiz me', 'practice exam', 'spaced review', 'mark my graph',
]
const directoryTerms = [
  'tutor', 'whiteboard', 'syllabus', 'textbook', 'quiz', 'practice exam',
  'spaced repetition', 'mark my graph', 'learnly',
]

function github(path, fields) {
  const args = ['api', '--hostname', 'github.com', '--method', 'GET', path, '--jq', fields]
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 30000 }))
}

function positions(ids, target) {
  const rank = ids.findIndex(id => id.toLowerCase() === target.toLowerCase()) + 1
  return { checked: ids.length, position: rank || null, firstThree: ids.slice(0, 3) }
}

function repositories(terms) {
  const query = terms + ' is:public'
  const path = 'search/repositories?' + new URLSearchParams({ q: query, per_page: 100 })
  const result = github(path,
    '{total: .total_count, partial: .incomplete_results, ids: [.items[] | select(.private == false) | .full_name]}')
  if (result.partial || result.ids.length !== Math.min(result.total, 100)) {
    throw new Error('Incomplete results for ' + query)
  }
  return { query, total: result.total, ...positions(result.ids, repo) }
}

async function directory(term, owner, target = slug) {
  const params = new URLSearchParams({ q: term, limit: 100 })
  if (owner) params.set('owner', owner)
  const url = 'https://skills.sh/api/search?' + params
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(url + ' returned ' + response.status)
  const { skills, searchType } = await response.json()
  return { url, searchType, ...positions(skills.map(skill => skill.id), target) }
}

async function listingPage() {
  // An HTTP 200 can contain a missing-skill message. Inspect the rendered text too.
  const page = await fetch('https://skills.sh/' + slug, { signal: AbortSignal.timeout(20000) })
  if (!page.ok && page.status !== 404) throw new Error(page.url + ' returned ' + page.status)
  const html = await page.text()
  const text = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, ' ')
  return {
    url: page.url,
    status: page.status,
    showsInstall: /npx\s+skills\s+add\s+(?:https:\/\/github\.com\/)?taz33m\/learnly\.sh\s+--skill\s+learnly\b/i.test(text.replace(/\s+/g, ' ')),
    missingMessage: /404\s+learnly\s+isn.{1,8}t available in this repository/i.test(text.replace(/\s+/g, ' ')),
    noindex: /<meta[^>]+name="robots"[^>]+noindex/i.test(html),
  }
}

const started = new Date().toISOString()
if (process.argv.includes('--listing')) {
  // A known listing distinguishes an empty result from a broken search service.
  const control = await directory('find-skills', undefined, 'vercel-labs/skills/find-skills')
  if (!control.position) throw new Error('Directory control missing. Treat Learnly search as inconclusive.')
  const byName = await directory('learnly')
  const byOwner = await directory('learnly', 'Taz33m')
  const listing = await listingPage()
  const missing = listing.status === 404 || listing.missingMessage
  const result = byName.position || byOwner.position ? 'found in search'
    : missing ? 'listing unavailable'
    : listing.showsInstall ? 'direct listing available, search miss' : 'search miss, inspect listing'
  console.log(JSON.stringify({ started, result, control, byName, byOwner, listing }, null, 2))
} else {

  const metadata = github('repos/' + repo, '{full_name, description, topics, homepage, visibility}')
  if (metadata.visibility !== 'public') throw new Error('Source must be public')
  const revision = github('repos/' + repo + '/commits/HEAD', '.sha | tojson')
  const searches = []
  for (const term of githubTerms) {
    searches.push({
      global: repositories(term),
      owner: repositories(term + ' user:Taz33m'),
      readme: repositories(term + ' user:Taz33m in:readme'),
    })
  }
  const controls = ['ai tutor skill whiteboard', 'topic:ai-tutor topic:agent-skills'].map(repositories)
  const directoryResults = []
  for (const term of directoryTerms) directoryResults.push(await directory(term))
  directoryResults.push(await directory('learnly', 'Taz33m'))

  const listing = await listingPage()
  const finished = new Date().toISOString()
  console.log(JSON.stringify({ started, finished, revision, metadata, searches, controls, directoryResults, listing }, null, 2))
}
