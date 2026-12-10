# OpenLint Agent Skills ruleset

> **Status: incubating.** This is a community ruleset. It is not part of any default ruleset, it is not listed on [rules.openlint.org](https://rules.openlint.org), and it is not published to npm. It stays here, separate, while the rules settle and the specification's maintainers are invited in. The lifecycle (incubating → maintained → co-owned → federated) is proposed in [openlint#40](https://github.com/openlint/openlint/issues/40). Discussion: [openlint#11](https://github.com/openlint/openlint/issues/11).

Lint [Agent Skills](https://agentskills.io/specification), the `SKILL.md` directories that Claude, Codex, Gemini CLI, Cursor and other agents load on demand.

## How it works

A `SKILL.md` file is YAML frontmatter plus a Markdown body. Some of the specification's rules look outside the file: the name has to match the directory, and referenced files have to exist. OpenLint parses JSON and YAML documents, so `skill-envelope` captures a skill directory as one JSON document:

```json
{
  "agentSkill": "0.1.0",
  "directory": "invoice-reconciler",
  "frontmatter": { "name": "invoice-reconciler", "description": "…" },
  "nameMatchesDirectory": true,
  "body": { "lines": 18, "tokens": 120, "text": "…" },
  "links": [{ "href": "references/matching.md", "exists": true, "leavesSkill": false, "depth": 1 }]
}
```

The envelope records facts and decides nothing. Every rule uses a core function (`truthy`, `falsy`, `pattern`, `length`, `schema`, `enumeration`), so the same rules run on Spectral and vacuum.

If a link leaves the skill directory, its target is recorded as unknown (`exists: null`), not broken, because the envelope can't see the rest of the repository.

## Use

Until a release is published, install from Git:

```sh
npm install --save-dev github:openlint/ruleset-agent-skills
npx skill-envelope --out .skill-envelopes skills/*/
openlint lint ".skill-envelopes/*.skill.json" --ruleset node_modules/@openlint/ruleset-agent-skills/generated/ruleset.yaml
```

The ruleset has no format detector yet. Run it only on envelope files.

## Rules

There are 21 rules. [provenance.yaml](provenance.yaml) links each rule to the section of the [specification](https://agentskills.io/specification) it enforces, and records whether that section is normative or a recommendation.

| Area | Rules | Severity |
|---|---|---|
| The file | `skill-frontmatter-present`, `skill-frontmatter-parses` | error |
| Name | `skill-name-present`, `skill-name-format` | error |
| Name | `skill-name-matches-directory` | warn |
| Description | `skill-description-present`, `skill-description-max-length` | error |
| Description | `skill-description-min-length`, `skill-description-says-when` | warn |
| Optional fields | `skill-compatibility-max-length` | error |
| Optional fields | `skill-metadata-string-map`, `skill-allowed-tools-string` | warn |
| Optional fields | `skill-spec-keys-only`, `skill-license-declared` | info |
| Body | `skill-body-max-lines`, `skill-body-max-tokens` | warn |
| Links | `skill-links-resolve` | error |
| Links | `skill-links-self-contained`, `skill-references-one-level` | info |
| Safety | `skill-no-secret-literals` | error |
| Safety | `skill-no-pipe-to-shell` | warn |

### Two normative rules run as warnings

- **`skill-name-matches-directory`.** Many published skills sit at the root of their repository, so the directory is the repository name (`postmark-skills`) and the skill's name is something else (`postmark`). Installed, the skill lives in a directory the installer names. It's a warning until the specification says how a repository-root skill should be named.
- **`skill-metadata-string-map`.** OpenClaw and ClawHub skills put a nested `metadata.openclaw` object there, with `requires.env` lists and so on. The specification says strings only. It's a warning so this ecosystem convention is visible without failing every such skill.

### Calibration

Run against 1,875 skills that API providers publish, captured in the API Evangelist catalog on 2026-12-10:

- 91.1% raise no error.
- The most common findings: no `license` (54%), keys outside the specification (32%), a description that doesn't say when to use the skill (20%) and non-string `metadata` (14%).

Some captures hold only `SKILL.md`, so some `skill-links-resolve` findings there point to files the capture missed. On a real checkout, the rule is exact.

### Not checked yet

These need custom functions or a Markdown tree ([discussions/5](https://github.com/orgs/openlint/discussions/5)):

- that a destructive command (`rm -rf`, `DROP TABLE`, `--force`) comes with a confirmation or dry-run step;
- heading structure and sections in the body;
- that scripts in `scripts/` are referenced from `SKILL.md`;
- the well-known discovery index (`/.well-known/agent-skills/index.json`), which is a separate document type.

## Tests

```sh
npm install
npm test
```

The `invalid/` fixtures must, between them, fire every rule. A rule whose selector silently matches nothing fails the suite.

## License

Apache-2.0.
