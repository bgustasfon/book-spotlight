// A tiny test runner for tests.html: no framework, no build step.

const results = [];
const pending = [];
let currentGroup = '';

export function group(name, fn) {
  currentGroup = name;
  fn();
  currentGroup = '';
}

// fn may be async; report() waits for every test to settle.
export function test(name, fn) {
  const groupName = currentGroup;
  const index = pending.length;
  const run = (async () => {
    try {
      await fn();
      results.push({ index, group: groupName, name, ok: true });
    } catch (err) {
      results.push({ index, group: groupName, name, ok: false, message: err.message });
    }
  })();
  pending.push(run);
}

export async function assertRejects(promise, check = () => true, label = '') {
  try {
    await promise;
  } catch (err) {
    if (!check(err)) throw new Error(`${label} rejected with the wrong error: ${err.message}`.trim());
    return;
  }
  throw new Error(`${label} expected a rejection`.trim());
}

export function assertEqual(actual, expected, label = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${label} expected ${e}, got ${a}`.trim());
}

export function assert(condition, message = 'assertion failed') {
  if (!condition) throw new Error(message);
}

export function assertClose(actual, expected, tolerance = 1e-6, label = '') {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label} expected about ${expected}, got ${actual}`.trim());
  }
}

// For running the same tests outside a browser (for example from Node).
export function getResults() {
  return results;
}

export async function report(target) {
  await Promise.all(pending);
  // Async tests finish out of order; list them in the order they were written.
  results.sort((a, b) => a.index - b.index);
  const failed = results.filter((r) => !r.ok);
  const summary = document.createElement('h2');
  summary.className = failed.length ? 'fail' : 'pass';
  summary.textContent = failed.length
    ? `${failed.length} of ${results.length} tests failed`
    : `All ${results.length} tests passed`;
  target.append(summary);

  const list = document.createElement('ul');
  results.forEach((r) => {
    const li = document.createElement('li');
    li.className = r.ok ? 'pass' : 'fail';
    li.textContent = `${r.ok ? 'PASS' : 'FAIL'}  ${r.group ? `${r.group}: ` : ''}${r.name}${r.ok ? '' : `  (${r.message})`}`;
    list.append(li);
  });
  target.append(list);

  // Lets automated checks read the outcome without parsing the page.
  window.__testResults = { total: results.length, failed: failed.length, results };
  document.title = failed.length ? `FAIL (${failed.length})` : 'PASS';
}
