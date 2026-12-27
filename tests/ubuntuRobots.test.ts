import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { SECRET_NAMES } from '../scripts/robots/registry';
import { SERVER_WORKFLOWS } from '../scripts/robots/runner';
import { robotsServerUrls, ROBOTS_SERVER_URLS } from '../src/utils/opsLive';
import { selfUrl } from '../scripts/robots/runner';
import { changeRule } from '../src/utils/ownerFiles';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const exists = (p: string) => existsSync(new URL(`../${p}`, import.meta.url));

test('Ubuntu: installer, systemd unit, control command and key template are in the repo', () => {
  for (const p of ['scripts/robots/ubuntu/setup.sh', 'scripts/robots/ubuntu/sham-robots.service',
    'scripts/robots/ubuntu/sham-robotsctl.sh', 'scripts/robots/ubuntu/env.example', 'docs/UBUNTU_ROBOTS.md']) {
    assert.ok(exists(p), p);
  }
  for (const p of ['scripts/robots/ubuntu/setup.sh', 'scripts/robots/ubuntu/sham-robotsctl.sh']) {
    assert.ok(statSync(new URL(`../${p}`, import.meta.url)).mode & 0o111, `${p} is executable`);
    execFileSync('bash', ['-n', p], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
  }
  // Shaheen's proposals can never change how the robots' server runs.
  for (const p of ['scripts/robots/ubuntu/setup.sh', 'scripts/robots/ubuntu/sham-robots.service',
    'scripts/robots/ubuntu/sham-robotsctl.sh', 'scripts/robots/ubuntu/env.example']) {
    assert.equal(changeRule(p).allowed, false, p);
  }
});

test('Ubuntu: the same tools and pinned Bun as Render / Hugging Face, plus systemd', () => {
  const setup = read('scripts/robots/ubuntu/setup.sh');
  const docker = read('Dockerfile');
  const pkgs = (t: string) => /apt-get install -y --no-install-recommends ([^\n]+)/.exec(t)?.[1].trim().replace(/\s*\\$/, '').trim();
  assert.equal(pkgs(setup), pkgs(docker), 'the robots get the same apt packages on every host');
  assert.match(setup, /packageManager\.split\("@"\)\[1\]/, 'Bun version still comes from package.json');
  assert.match(setup, /npm install -g "bun@\$\{BUN_VERSION\}"/);
  assert.match(setup, /useradd --system --home-dir "\$BASE" --create-home --shell \/bin\/bash "\$USER_NAME"/);
  assert.match(setup, /\. '\$\{ENV_FILE\}'/, 'start.sh sources the owner\'s key file');
  assert.match(setup, /exec bash '\$\{PREFIX\}\/boot\.sh'/);
  assert.match(setup, /chmod 0640 "\$ENV_FILE"/, 'the key file is private');
  assert.match(setup, /systemctl enable --now "\$UNIT"/);

  const unit = read('scripts/robots/ubuntu/sham-robots.service');
  assert.match(unit, /^User=sham-robots$/m);
  assert.match(unit, /^ExecStart=\/opt\/sham-robots\/start\.sh$/m);
  assert.match(unit, /^After=network-online\.target$/m);
  assert.match(unit, /^Restart=on-failure$/m);
  assert.match(unit, /^KillSignal=SIGTERM$/m);
  assert.match(unit, /^TimeoutStopSec=40$/m);

  const ctl = read('scripts/robots/ubuntu/sham-robotsctl.sh');
  for (const cmd of ['status', 'logs', 'activate', 'rotate', 'run', 'token', 'keys', 'start', 'stop', 'restart', 'update', 'on', 'off', 'health']) {
    assert.match(ctl, new RegExp(`(?:^\\s*|\\|)${cmd}(?:\\||\\))`, 'm'), `sham-robots ${cmd}`);
  }
  assert.match(ctl, /"https:\/\/raw\.githubusercontent\.com\/\$\{REPO\}\/\$\{BRANCH\}\/scripts\/robots\/\$\{rel\}"/);
  assert.match(ctl, /--retry-all-errors/, 'a brief raw-CDN 404 after a merge is retried');
  assert.match(ctl, /curl -fsSL --retry 5 --retry-all-errors --retry-delay 2 \\\n\s+-H "Accept: application\/vnd\.github\.raw\+json" \\\n\s+"https:\/\/api\.github\.com\/repos\/\$\{REPO\}\/contents\/scripts\/robots\/\$\{rel\}\?ref=\$\{BRANCH\}"/, 'uses api.github.com raw media type without gh auth');
  const installer = read('scripts/robots/ubuntu/setup.sh');
  assert.match(installer, /fetch_remote\(\)/, 'the installer also fetches from the public API');
  assert.match(installer, /"https:\/\/api\.github\.com\/repos\/\$\{REPO\}\/contents\/\$\{path\}\?ref=\$\{BRANCH\}"/);
  assert.ok(installer.indexOf('api.github.com/repos/${REPO}/contents/${path}') < installer.indexOf('raw.githubusercontent.com/${REPO}/${BRANCH}/${path}'), 'the installer tries the API first');
  for (const p of ['scripts/robots/ubuntu/setup.sh', 'scripts/robots/ubuntu/sham-robotsctl.sh']) {
    assert.doesNotMatch(read(p), /gh api/, `${p} must not require gh authentication`);
  }
  assert.doesNotMatch(ctl, /\$\{USER_NAME\}/, 'rotate must not reference setup.sh-only variables under set -u');
  assert.doesNotMatch(ctl, /local rel=[^\n]*\$\{rel\}/, 'rel must be declared before it is interpolated under set -u');
  assert.match(ctl, /SERVICE_GROUP="\$\(stat -c '%G' "\$ENV_FILE"/, 'env file group is detected for chown');
  // Execute the real fetch() under bash -u with a stub curl: catches unbound-variable bugs in one line.
  const fn = /\n(fetch\(\) \{[\s\S]*?\n\})\n/.exec(ctl)?.[1];
  assert.ok(fn, 'fetch() is present');
  const stub = 'curl(){ local out="" prev=""; for a in "$@"; do if [ "$prev" = "-o" ]; then out="$a"; fi; prev="$a"; done; printf "%s\\n" "$*" > "$out"; }';
  const run = spawnSync('bash', ['-u', '-c', `REPO=org/repo; BRANCH=main; ${stub}; ${fn}; fetch boot.sh /tmp/fetch-smoke-$$; cat /tmp/fetch-smoke-$$; rm -f /tmp/fetch-smoke-$$`], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /api\.github\.com\/repos\/org\/repo\/contents\/scripts\/robots\/boot\.sh/);
  assert.match(ctl, /read -r -s token_value/, 'the GitHub token is entered silently, never echoed');
  assert.match(ctl, /\^\[A-Za-z0-9_.-\]\{20,\}\$/, 'only a real token shape is accepted');
});

test('the Arabic guide offers the one-command token step first', () => {
  const guide = read('docs/UBUNTU_ROBOTS.md');
  assert.ok(guide.indexOf('sudo sham-robots token') < guide.indexOf('sudo sham-robots keys'));
});

test('Ubuntu: no keys in the repository; the key template lists every secret and the local settings', () => {
  const env = read('scripts/robots/ubuntu/env.example');
  for (const name of SECRET_NAMES) {
    assert.match(env, new RegExp(`^${name}=''$`, 'm'), `${name} is present and empty`);
  }
  for (const line of ['PORT=\'10000\'', 'ROBOTS_BIND=\'127.0.0.1\'', 'ROBOTS_HEAVY=\'1\'',
    'ROBOTS_KEEP_AWAKE=\'0\'', 'ROBOTS_WORK_DIR=', 'ROBOTS_STATE_DIR=', 'TEACHER_MODEL_CACHE=',
    'ROBOTS_NODE_OPTIONS=', 'CHROME_PATH=\'\'', 'HOME=']) {
    assert.ok(env.includes(line), line);
  }
  // Every secret in the template is empty — no copied key ever lands in Git.
  for (const line of env.split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && SECRET_NAMES.includes(m[1])) assert.equal(m[2], "''", `${m[1]} must be empty`);
  }
});

test('the local Ubuntu server binds to localhost while hosted copies keep 0.0.0.0', () => {
  assert.match(read('scripts/robots/boot.sh'), /process\.env\.ROBOTS_BIND\|\|'0\.0\.0\.0'/);
  const server = read('scripts/robots/server.mts');
  assert.match(server, /const HOST = env\.ROBOTS_BIND\?\.trim\(\) \|\| '0\.0\.0\.0'/);
  assert.match(server, /\}\)\.listen\(PORT, HOST,/);
  assert.doesNotMatch(server, /سيرفر Render/);
});

test('the optional Ubuntu address reaches selfUrl and the ops map, without changing the fallbacks', () => {
  assert.equal(selfUrl({ ROBOTS_PUBLIC_URL: 'https://robots.example.com/' }), 'https://robots.example.com');
  assert.equal(selfUrl({ ROBOTS_PUBLIC_URL: 'http://127.0.0.1:10000' }), 'http://127.0.0.1:10000');
  assert.equal(selfUrl({ RENDER_EXTERNAL_URL: 'https://sham-robots.onrender.com/' }), 'https://sham-robots.onrender.com');
  assert.deepEqual([...robotsServerUrls()], [...ROBOTS_SERVER_URLS]);
  assert.deepEqual([...robotsServerUrls(undefined)], ['https://sham3331-sham-robots.hf.space', 'https://sham-robots.onrender.com']);
  assert.deepEqual([...robotsServerUrls('https://robots.example.com/')],
    ['https://robots.example.com', 'https://sham3331-sham-robots.hf.space', 'https://sham-robots.onrender.com']);
});

test('the Arabic owner guide explains the Ubuntu install, keys and fallback', () => {
  const guide = read('docs/UBUNTU_ROBOTS.md');
  assert.match(guide, /scripts\/robots\/ubuntu\/setup\.sh/);
  assert.match(guide, /sudo sham-robots keys/);
  assert.match(guide, /\/etc\/sham-robots\/env/);
  assert.match(guide, /ROBOTS_GITHUB_TOKEN/);
  assert.match(guide, /sudo sham-robots off/);
  assert.match(guide, /http:\/\/127\.0\.0\.1:10000/);
  const dist = read('docs/ROBOT_DISTRIBUTION.md');
  assert.match(dist, /UBUNTU_ROBOTS\.md/);
  assert.match(dist, /Ubuntu machine is the primary home/);
});

test('Ubuntu: activation and one-shot rotation of every robot, still under the owner gates', () => {
  const ctl = read('scripts/robots/ubuntu/sham-robotsctl.sh');
  const listed = /^ROBOT_LIST='([^']+)'$/m.exec(ctl)?.[1]?.split(/\s+/).filter(Boolean) || [];
  assert.deepEqual(listed, [...SERVER_WORKFLOWS], 'rotate enqueues every server robot in the server order');
  assert.match(ctl, /systemctl enable --now "\$UNIT"/, 'activate enables the service at boot');
  assert.match(ctl, /ROBOTS_RUN_NOW='\$\{ROBOT_LIST\}'/, 'rotation uses the server\'s existing one-shot start list');
  assert.ok(ctl.includes("sed -i '/^ROBOTS_RUN_NOW=/d'"), 'the one-shot list is removed so restarts do not repeat the rotation');
  assert.match(ctl, /src\/data\/owner\/controls\.json/);
  assert.match(ctl, /src\/data\/owner\/state-orders\.json/);
  assert.match(ctl, /فرامل الطوارئ/, 'activation reports the owner\'s brake without touching his switches');
  assert.doesNotMatch(ctl, /controls\.json['"]?\s*<<|sed .*controls\.json/, 'never edits owner switches');
  const guide = read('docs/UBUNTU_ROBOTS.md');
  assert.ok(guide.indexOf('sudo sham-robots activate') < guide.indexOf('sudo sham-robots rotate'));
});

test('Ubuntu: rotate keeps the pending one-shot list until the server is actually up', () => {
  const ctl = read('scripts/robots/ubuntu/sham-robotsctl.sh');
  const rotateBody = /\n  rotate\)\n([\s\S]*?)\n    ;;\n/.exec(ctl)?.[1];
  assert.ok(rotateBody, 'rotate case can be extracted for a bash -u smoke test');
  const listed = /^ROBOT_LIST='([^']+)'$/m.exec(ctl)?.[1] || SERVER_WORKFLOWS.join(' ');
  const runRotate = (statusJson: string) => {
    const envPath = `/tmp/sham-rotate-${process.pid}-${Math.random().toString(36).slice(2)}`;
    const stubs = [
      'set -euo pipefail',
      'need_root() { :; }',
      'systemctl() { :; }',
      'chown() { :; }',
      'sleep() { :; }',
      `curl() { printf '%s' '${statusJson}'; }`,
      `ENV_FILE='${envPath}'; UNIT='sham-robots.service'; URL='http://127.0.0.1:10000'; SERVICE_GROUP='sham-robots'`,
      `ROBOT_LIST='${listed}'`,
      rotateBody,
      `if grep -q '^ROBOTS_RUN_NOW=' '${envPath}'; then echo PENDING; else echo CLEARED; fi`,
      `rm -f '${envPath}'`,
    ].join('\n');
    return spawnSync('bash', ['-u', '-c', stubs], { encoding: 'utf8' });
  };
  const booting = runRotate('سيرفر الروبوتات بيتجهز…');
  assert.equal(booting.status, 0, booting.stderr);
  assert.match(booting.stdout, /PENDING/, 'a booting server keeps the one-shot list so it starts the rotation itself');
  assert.match(booting.stdout, /اتسجّلت/, 'the owner is told the list is pending');
  const ready = runRotate('{"ok":true}');
  assert.equal(ready.status, 0, ready.stderr);
  assert.match(ready.stdout, /CLEARED/, 'the one-shot list is removed once the server is ready');
  assert.match(ready.stdout, /اتصفّت كل الروبوتات في الطابور/);
});

test('Ubuntu: run a single robot (the school) and show the Internet gateway token in status', () => {
  const ctl = read('scripts/robots/ubuntu/sham-robotsctl.sh');
  assert.match(ctl, /SHAM_ADMIN_TOKEN='\[\^'\]\{10,\}'/, 'status reports the gateway token presence without printing it');
  assert.match(ctl, /بوابة الإنترنت/, 'status explains the gateway connection');
  const runBody = /\n  run\)\n([\s\S]*?)\n    ;;\n/.exec(ctl)?.[1];
  assert.ok(runBody, 'run case can be smoke-tested');
  const envPath = `/tmp/sham-run-${process.pid}`;
  const script = (target: string) => [
    'set -euo pipefail',
    'need_root() { :; }', 'systemctl() { :; }', 'chown() { :; }', 'sleep() { :; }',
    'curl() { printf "%s" \'{"ok":true}\'; }',
    `ENV_FILE='${envPath}'; UNIT='sham-robots.service'; URL='http://127.0.0.1:10000'; SERVICE_GROUP='sham-robots'`,
    `ROBOT_LIST='${SERVER_WORKFLOWS.join(' ')}'`,
    `set -- run '${target}'`,
    runBody,
    `grep '^ROBOTS_RUN_NOW=' '${envPath}' || true`,
    `rm -f '${envPath}'`,
  ].join('\n');
  const ok = spawnSync('bash', ['-u', '-c', script('shaheen-discover.yml')], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /اتصفّ الروبوت shaheen-discover\.yml/);
  assert.doesNotMatch(ok.stdout, /^ROBOTS_RUN_NOW=/m, 'one-shot list is removed once the server is ready');
  const bad = spawnSync('bash', ['-u', '-c', script('not-a-robot.yml')], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /اسم روبوت مش معروف/);
  assert.doesNotMatch(bad.stdout, /^ROBOTS_RUN_NOW=/m);
});
