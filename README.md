# @kahlani84/pnpm-config

One version catalog for my repos, published as a [pnpm config dependency](https://pnpm.io/config-dependencies).
It holds **only version numbers**: no code, no hooks. A repo takes its shared versions from here instead of pinning
its own, so a bump happens once, here, then in each repo as a routine update.

The plan, the reasons and the security notes live in the home lab's runbook 08 (`danielgebhardt/home-lab`,
`runbooks/08-pnpm-catalog.md`; decisions 90–92).

## Using it in a repo (pnpm 12.15 or newer)

```yaml
# pnpm-workspace.yaml
configDependencies:
  "@kahlani84/pnpm-config": "1.1.0"
include:
  "@kahlani84/pnpm-config": [catalog, catalogs.game]
pnpmfile: []
minimumReleaseAgeStrict: true
```

Then in `package.json`: `"vite": "catalog:"` for the default catalog, `"phaser": "catalog:game"` for the games'.

- `include` hands this package exactly those two catalogs; it can't set anything else.
- `pnpmfile: []`: no pnpmfile is loaded, so nothing from npm runs at install.
- `minimumReleaseAgeStrict: true`: without it, pnpm 12 installs a version younger than a day anyway and only adds
  it to `minimumReleaseAgeExclude`. With it, a version under a day old is refused, this package included.

## A version bump

1. A pull request that edits [`config.yaml`](config.yaml) and bumps `version` in `package.json`: exact versions
   only, each at least a day old. The `check` workflow resolves every entry with pnpm and fails otherwise
   (`node scripts/check-catalog.mjs` locally).
2. After the merge, the owner tags `v<version>` on `main` and approves the `publish` run in the `npm` environment.
3. A day later at the earliest, each repo: `pnpm update @kahlani84/pnpm-config`, its checks, a pull request.

Publishing: GitHub Actions only, through npm's trusted publishing (no token), with provenance; tags `v*` only by the
owner (a tag ruleset); every run needs the owner's approval.

1.0.0 was published once by hand (npm offers trusted publishing only for a package that exists); every version from
1.0.1 on comes from the `publish` workflow, with provenance. The catalog itself is the same in 1.0.0 and 1.0.1.
