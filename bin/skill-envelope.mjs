#!/usr/bin/env node
// Turns an Agent Skill directory into the JSON document this ruleset lints.
//
// A SKILL.md is YAML frontmatter plus a Markdown body, and several of the specification's rules
// (the name matches the directory, linked files exist) look outside the file. OpenLint parses
// JSON and YAML documents, so this captures the skill as one: the frontmatter as parsed, the body
// as text with its size, every relative link and whether it resolves, and the directory name.
// The rules stay plain core-function rules; nothing here decides pass or fail.
//
// Usage: skill-envelope <skill-dir> [<skill-dir> ...]   (one envelope per line on stdout,
//        or a single envelope when given one directory)
//        skill-envelope --out <dir> <skill-dir> ...        (writes <out>/<directory>.skill.json)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const YAML = require('yaml');

export const ENVELOPE_VERSION = '0.1.0';
const FM_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const LINK_RE = /\]\(([^)\s#]+)(?:#[^)]*)?\)/g;

export function envelope(skillDir) {
  const dir = path.resolve(skillDir);
  const directory = path.basename(dir);
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  const env = { agentSkill: ENVELOPE_VERSION, directory }; // frontmatter is left out, not null, when absent: one finding, not five

  let body = text;
  const m = FM_RE.exec(text);
  if (m) {
    body = text.slice(m[0].length);
    try {
      const fm = YAML.parse(m[1]);
      if (fm && typeof fm === 'object' && !Array.isArray(fm)) env.frontmatter = fm;
      else env.frontmatterError = 'frontmatter is not a mapping';
    } catch (e) {
      env.frontmatterError = String(e.message).split('\n')[0];
    }
  }
  const name = env.frontmatter && env.frontmatter.name;
  if (typeof name === 'string') env.nameMatchesDirectory = name === directory;

  env.body = { lines: body.split('\n').length, tokens: Math.floor(body.length / 4), text: body };

  env.links = [];
  for (const [, href] of body.matchAll(LINK_RE)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/')) continue; // absolute: not ours to check
    if (href.includes('${') || href.includes('{{')) continue; // templated
    const rel = path.posix.normalize(decodeURIComponent(href.split('?')[0]));
    const leavesSkill = rel.startsWith('..');
    env.links.push({
      href,
      // Outside the skill we cannot see the rest of the repository: unknown, never "broken".
      exists: leavesSkill ? null : fs.existsSync(path.join(dir, rel)),
      leavesSkill,
      depth: leavesSkill ? null : rel.split('/').length - 1,
    });
  }
  return env;
}

function main(argv) {
  let out = null;
  const dirs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') out = argv[++i];
    else dirs.push(argv[i]);
  }
  if (!dirs.length) {
    process.stderr.write('usage: skill-envelope [--out <dir>] <skill-dir> [...]\n');
    process.exit(2);
  }
  for (const d of dirs) {
    const env = envelope(d);
    if (out) {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, `${env.directory}.skill.json`), JSON.stringify(env, null, 2) + '\n');
    } else {
      process.stdout.write(JSON.stringify(env, null, dirs.length === 1 ? 2 : 0) + '\n');
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('skill-envelope')) main(process.argv.slice(2));
