export interface TestResult {
  index: number;
  args: string;
  expected: string;
  actual: string;
  passed: boolean;
  error?: string;
  ms: number;
}

/**
 * Runs the candidate's JavaScript against the challenge tests in a throwaway Web Worker,
 * so infinite loops can be killed and the page stays responsive.
 */
export function runJsTests(
  code: string,
  functionName: string,
  tests: { args_json: string; expected_json: string }[],
  timeoutMs = 4000,
): Promise<{ results: TestResult[]; timedOut: boolean; logs: string[] }> {
  const harness = `
const __logs = [];
const console = { log: (...a) => __logs.push(a.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ")) };
console.error = console.log; console.warn = console.log; console.info = console.log;
function __canon(v) {
  if (Array.isArray(v)) return v.map(__canon);
  if (v && typeof v === "object") return Object.keys(v).sort().reduce((o, k) => (o[k] = __canon(v[k]), o), {});
  return v;
}
self.onmessage = (e) => {
  const { tests, fnName } = e.data;
  const results = [];
  let fn;
  try {
    ${code}
    ;fn = typeof ${/^[A-Za-z_$][\w$]*$/.test(functionName) ? functionName : "undefined"} === "function" ? ${/^[A-Za-z_$][\w$]*$/.test(functionName) ? functionName : "undefined"} : undefined;
  } catch (err) {
    self.postMessage({ fatal: String(err && err.message || err), logs: __logs });
    return;
  }
  if (!fn) { self.postMessage({ fatal: "Couldn't find a function named " + fnName + ".", logs: __logs }); return; }
  tests.forEach((t, index) => {
    const start = performance.now();
    try {
      const args = JSON.parse(t.args_json);
      const actual = fn(...(Array.isArray(args) ? args : [args]));
      const expected = JSON.parse(t.expected_json);
      const passed = JSON.stringify(__canon(actual)) === JSON.stringify(__canon(expected));
      results.push({ index, args: t.args_json, expected: t.expected_json, actual: JSON.stringify(actual) ?? "undefined", passed, ms: performance.now() - start });
    } catch (err) {
      results.push({ index, args: t.args_json, expected: t.expected_json, actual: "", passed: false, error: String(err && err.message || err), ms: performance.now() - start });
    }
  });
  self.postMessage({ results, logs: __logs });
};`;

  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([harness], { type: "text/javascript" }));
    let worker: Worker;
    try {
      worker = new Worker(url);
    } catch {
      URL.revokeObjectURL(url);
      return resolve({ results: [], timedOut: false, logs: ["Your browser blocked the test runner."] });
    }
    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ results: [], timedOut: true, logs: [] });
    }, timeoutMs);
    worker.onmessage = (e) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      const d = e.data;
      if (d.fatal) resolve({ results: [], timedOut: false, logs: [...d.logs, `Error: ${d.fatal}`] });
      else resolve({ results: d.results, timedOut: false, logs: d.logs });
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      e.preventDefault();
      resolve({ results: [], timedOut: false, logs: [`Syntax error: ${e.message}`] });
    };
    worker.postMessage({ tests, fnName: functionName });
  });
}
