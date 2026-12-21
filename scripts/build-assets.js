#!/usr/bin/env node
// Builds everything the UI needs so the app works fully offline:
//   1. Compiles Tailwind CSS into src/styles/app.css (replaces the old runtime CDN script).
//   2. Copies the Inter font into src/fonts/ (replaces the Google Fonts request).
// Runs automatically before `npm start` and `npm run dist`.
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const fontsDir = path.join(root, 'src', 'fonts');

fs.mkdirSync(fontsDir, { recursive: true });
const fontSrc = path.join(root, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2');
fs.copyFileSync(fontSrc, path.join(fontsDir, 'inter-latin-wght-normal.woff2'));
console.log('✔ Copied Inter font');

const tailwindBin = path.join(root, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
execFileSync(process.execPath, [
    tailwindBin,
    '-c', path.join(root, 'tailwind.config.js'),
    '-i', path.join(root, 'src', 'styles', 'input.css'),
    '-o', path.join(root, 'src', 'styles', 'app.css'),
    '--minify'
], { stdio: 'inherit', cwd: root });
console.log('✔ Built src/styles/app.css');
