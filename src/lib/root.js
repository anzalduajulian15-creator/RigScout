// Where Windows itself is installed. The setting called SystemRoot can be changed by any program for its user, and RigWingman may run as administrator.
// So the folder is taken from where this running program got its own copy of ntdll.dll, which Windows alone decides.
const rootOf = (list) => { for (const f of list || []) { const m = /^(?:\\\\\?\\)?([a-z]:\\[^"\r\n]{1,80})\\system32\\ntdll\.dll$/i.exec(String(f)); if (m) return m[1]; } return null; };
function fix(env = process.env, report = process.report) {
  try { report.excludeNetwork = true; const r = report.getReport(), root = rootOf((typeof r === 'string' ? JSON.parse(r) : r).sharedObjects); if (root) { env.SystemRoot = root; env.windir = root; } return root; } catch { return null; }
}
module.exports = { rootOf, fix };
