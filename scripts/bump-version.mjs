import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const kind = process.argv[2] || 'patch'; // patch | minor | major
const customTitle = process.argv.slice(3).join(' ').trim();

const pkgPath = path.join(root, 'package.json');
const changelogPath = path.join(root, 'changelog.json');
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const changelog = JSON.parse(fs.readFileSync(changelogPath, 'utf8'));

const parts = String(pkg.version).split('.').map((n) => parseInt(n, 10) || 0);
let [major, minor, patch] = [parts[0] ?? 1, parts[1] ?? 0, parts[2] ?? 0];

if (kind === 'major') {
  major += 1;
  minor = 0;
  patch = 0;
} else if (kind === 'minor') {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const nextVersion = `${major}.${minor}.${patch}`;
const prevBuild = Number(changelog.releases?.[0]?.buildNumber || 1);
const nextBuild = prevBuild + 1;
const today = new Date().toISOString().slice(0, 10);

pkg.version = nextVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

changelog.releases.unshift({
  version: nextVersion,
  buildNumber: nextBuild,
  date: today,
  title: customTitle || `Release v${nextVersion}`,
  summary: customTitle || 'Bug fixes, performance improvements, and UI polish.',
  added: [],
  changed: [customTitle || `Updated to v${nextVersion}.`],
  fixed: [],
  removed: [],
});
fs.writeFileSync(changelogPath, JSON.stringify(changelog, null, 2) + '\n', 'utf8');

let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${nextBuild}`);
gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${nextVersion}"`);
fs.writeFileSync(gradlePath, gradle, 'utf8');

execSync('node scripts/generate-release-notes.mjs', { stdio: 'inherit', cwd: root });
console.log(`Bumped SoundVault to v${nextVersion} (build #${nextBuild}).`);
