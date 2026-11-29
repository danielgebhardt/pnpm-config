// Checks config.yaml with pnpm itself, before anything is published: every entry must be an exact version that
// exists on npm and is old enough for pnpm's minimumReleaseAge (a day by default; enforced with minimumReleaseAgeStrict). Builds a scratch project in
// .check/ whose pnpm-workspace.yaml includes ../config.yaml the way a repo includes the published package, depends
// on every entry through "catalog:" / "catalog:<name>", and runs `pnpm install --lockfile-only` there.
// Run from the repo root: node scripts/check-catalog.mjs   (needs Node 24 and pnpm 12.15 or newer on PATH)
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

// config.yaml is kept in one simple shape: "catalog:" with two-space entries, "catalogs:" with two-space catalog
// names and four-space entries. Anything else fails here, so the shape can't drift unnoticed.
const deps = {}
const errors = []
let section = null
let lineNo = 0
for (const line of readFileSync('config.yaml', 'utf8').split('\n')) {
  lineNo++
  if (/^\s*(#|$)/.test(line)) continue
  let m
  if (line === 'catalog:') { section = 'catalog:'; continue }
  if (line === 'catalogs:') { section = null; continue }
  if ((m = line.match(/^  ([a-z][a-z0-9-]*):$/))) { section = `catalog:${m[1]}`; continue }
  if ((m = line.match(/^( {2}| {4})("?)(@?[a-z0-9][a-z0-9._/-]*)\2: (\S+)$/))) {
    const [, indent, , name, version] = m
    const want = section === 'catalog:' ? 2 : 4
    if (!section || indent.length !== want) { errors.push(`line ${lineNo}: "${name}" is outside a catalog`); continue }
    if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push(`line ${lineNo}: ${name} ${version} isn't an exact version`)
    if (deps[name]) errors.push(`line ${lineNo}: ${name} is in two catalogs`)
    deps[name] = section
    continue
  }
  errors.push(`line ${lineNo}: not understood: ${line}`)
}
if (Object.keys(deps).length === 0) errors.push('no entries found')
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }

mkdirSync('.check', { recursive: true })
writeFileSync('.check/package.json', JSON.stringify({ name: 'catalog-check', private: true, dependencies: deps }, null, 2) + '\n')
// The same include a repo writes: the default catalog and each named one, listed (catalogs alone would also own the
// default catalog, and pnpm refuses a setting with two owners).
const owned = [...new Set(Object.values(deps))].map(c => (c === 'catalog:' ? 'catalog' : `catalogs.${c.slice(8)}`))
// minimumReleaseAgeStrict: without it, pnpm 12 installs an exact version younger than a day anyway and only adds it
// to minimumReleaseAgeExclude (tried Nov 29 with a nightly TypeScript); with it, the check fails, as a repo would.
writeFileSync('.check/pnpm-workspace.yaml',
  `include:\n  ../config.yaml: [${owned.join(', ')}]\npnpmfile: []\nminimumReleaseAgeStrict: true\n`)
console.log(`checking ${Object.keys(deps).length} entries: ` + Object.entries(deps).map(([n, c]) => `${n} (${c})`).join(', '))
execFileSync('pnpm', ['install', '--lockfile-only', '--ignore-scripts'], { cwd: '.check', stdio: 'inherit' })
console.log('catalog check passed')
