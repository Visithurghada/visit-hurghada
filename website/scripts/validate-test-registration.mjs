import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(
  fs.readFileSync('package.json', 'utf8')
);

const scripts = pkg.scripts;

const isTestFile = filename =>
  /\.test\.(mjs|js|ts)$/.test(filename);

function discover(directory) {
  return fs.readdirSync(directory, {
    withFileTypes: true
  }).flatMap(entry => {
    const filename = path.posix.join(
      directory,
      entry.name
    );

    if (entry.isDirectory()) {
      return discover(filename);
    }

    return entry.isFile() && isTestFile(filename)
      ? [filename]
      : [];
  });
}

const inventory = discover('tests').sort();
const registered = [];
const unresolved = [];
let safeguardInvocations = 0;

function inspectScript(name, stack = []) {
  assert.ok(
    !stack.includes(name),
    `Recursive script: ${name}`
  );

  assert.equal(
    typeof scripts[name],
    'string',
    `Missing script: ${name}`
  );

  for (const part of scripts[name].split('&&')) {
    const command = part.trim();

    const nested = command.match(
      /^npm run ([A-Za-z0-9:_-]+)$/
    );

    if (nested) {
      inspectScript(
        nested[1],
        [...stack, name]
      );

      continue;
    }

    if (
      name === 'test:registration' &&
      command === 'node scripts/validate-test-registration.mjs'
    ) {
      safeguardInvocations++;
      continue;
    }

    const tokens = command.split(/\s+/);

    if (
      tokens[0] !== 'node' ||
      !tokens.includes('--test')
    ) {
      unresolved.push(command);
      continue;
    }

    const files = tokens.filter(token =>
      token.startsWith('tests/') &&
      isTestFile(token)
    );

    if (files.length === 0) {
      unresolved.push(command);
      continue;
    }

    registered.push(...files);
  }
}

inspectScript('test');

const unique = [...new Set(registered)].sort();

const missing = inventory.filter(
  file => !unique.includes(file)
);

const unknown = unique.filter(
  file => !inventory.includes(file)
);

const duplicates = unique.filter(
  file => registered.filter(
    candidate => candidate === file
  ).length > 1
);

const summary = {
  discoveredTestFiles: inventory.length,
  registeredTestFiles: unique.length,
  missing,
  unknown,
  duplicates,
  unresolved,
  safeguardInvocations,
  registrationCoveragePercent:
    inventory.length === 0
      ? 0
      : unique.length / inventory.length * 100
};

console.log(JSON.stringify(summary, null, 2));

assert.ok(inventory.length > 0);
assert.deepEqual(missing, []);
assert.deepEqual(unknown, []);
assert.deepEqual(duplicates, []);
assert.deepEqual(unresolved, []);
assert.equal(safeguardInvocations, 1);
assert.deepEqual(unique, inventory);

console.log('PASS: Complete test registration coverage');
