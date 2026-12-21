#!/usr/bin/env node
'use strict';

// Changelog helper for releases.
//   node scripts/changelog.js check          fail unless "## [Unreleased]" has content (runs before `npm version`)
//   node scripts/changelog.js stamp          turn "Unreleased" into the new version + date (runs during `npm version`)
//   node scripts/changelog.js notes <ver>    print the notes of one version (used by GitHub Actions)

const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'CHANGELOG.md');
const REPO = 'https://github.com/xXSalamanderXx/du-limiter';
const text = fs.readFileSync(file, 'utf8');

function section(heading) {
    const lines = text.split('\n');
    const start = lines.findIndex(l => l.startsWith(`## [${heading}]`));
    if (start === -1) return null;
    let end = lines.findIndex((l, i) => i > start && /^## \[|^\[[^\]]+\]: /.test(l));
    if (end === -1) end = lines.length;
    return lines.slice(start + 1, end).join('\n').trim();
}

const [cmd, arg] = process.argv.slice(2);

if (cmd === 'check') {
    if (!section('Unreleased')) {
        console.error('\n✖ CHANGELOG.md has nothing under "## [Unreleased]".');
        console.error('  Describe what changed there first; it becomes the GitHub release notes.\n');
        process.exit(1);
    }
} else if (cmd === 'stamp') {
    const version = require('../package.json').version;
    const date = new Date().toISOString().slice(0, 10);
    const previous = (text.match(/^## \[(\d+\.\d+\.\d+)\]/m) || [])[1];
    let out = text.replace('## [Unreleased]\n', `## [Unreleased]\n\n## [${version}] - ${date}\n`);
    out = out.replace(/^\[Unreleased\]: .*$/m, `[Unreleased]: ${REPO}/compare/v${version}...HEAD\n` +
        `[${version}]: ${previous ? `${REPO}/compare/v${previous}...v${version}` : `${REPO}/releases/tag/v${version}`}`);
    fs.writeFileSync(file, out.replace(/\n{3,}/g, '\n\n'));
    console.log(`CHANGELOG.md: Unreleased → ${version} (${date})`);
} else if (cmd === 'notes') {
    const notes = section(String(arg || '').replace(/^v/, ''));
    if (!notes) { console.error(`No CHANGELOG.md section for ${arg}`); process.exit(1); }
    process.stdout.write(`${notes}\n`);
} else {
    console.error('Usage: changelog.js check | stamp | notes <version>');
    process.exit(2);
}
