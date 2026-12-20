const BASE = (process.env.SMOKE_BASE_URL || 'https://erp.irsale.fr').replace(/\/+$/, '');
const PASSWORD = process.env.SMOKE_PASSWORD || 'password';

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function login(email) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: BASE },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const cookies = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
  return { ok: res.status === 200 && Boolean(cookies), status: res.status, cookies };
}

async function call(auth, method, path, body = null, binary = false) {
  const headers = { Accept: binary ? '*/*' : 'application/json', Origin: BASE };
  if (auth?.cookies) headers.Cookie = auth.cookies;
  let payload;
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  if (binary) {
    return { status: res.status, buf: Buffer.from(await res.arrayBuffer()) };
  }
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  console.log(`\nRunning ENCG-ERP Smoke Check against ${BASE}...\n`);

  // 1. Public agenda
  const pub = await call(null, 'GET', '/api/public/events');
  check('Public GET /api/public/events', pub.status === 200, `HTTP ${pub.status}`);

  // 2. Student portal + RBAC
  const student = await login('president.club@encg-fes.ac.ma');
  check('Student login', student.ok, `HTTP ${student.status}`);
  if (student.ok) {
    const dash = await call(student, 'GET', '/api/student-portal/dashboard');
    const secCount = dash.json?.data?.section_students_count;
    check('Student dashboard + real section_students_count', dash.status === 200 && Number(secCount) > 0, `HTTP ${dash.status}, count=${secCount}`);

    const recs = await call(student, 'GET', '/api/student/recommendations');
    check('Student /api/student/recommendations', recs.status === 200, `HTTP ${recs.status}`);

    const rbac = await call(student, 'GET', '/api/students');
    check('Student RBAC blocked from /api/students (403)', rbac.status === 403, `HTTP ${rbac.status}`);
  }

  // 3. Professor portal + PDF + CGI segregation
  const prof = await login('chraibi.amina@encg-fes.ma');
  check('Professor login', prof.ok, `HTTP ${prof.status}`);
  if (prof.ok) {
    const surv = await call(prof, 'GET', '/api/professor/my-surveillances');
    check('Professor /api/professor/my-surveillances', surv.status === 200, `HTTP ${surv.status}`);

    const pdf = await call(prof, 'GET', '/api/professor-portal/workload-pdf', null, true);
    check('Professor workload PDF (%PDF-)', pdf.status === 200 && pdf.buf.subarray(0, 5).toString() === '%PDF-', `HTTP ${pdf.status}, bytes=${pdf.buf.length}`);

    const cgi = await call(prof, 'POST', '/api/professor-portal/documents', {
      document_type: 'attestation_vacation',
      purpose: 'Smoke CGI check',
    });
    check('Professor CGI segregation (403 on vacataire doc)', cgi.status === 403, `HTTP ${cgi.status}`);
  }

  // 4. Agent Communication + RBAC
  const agent = await login('communication@encg-fes.ac.ma');
  check('Agent Communication login', agent.ok, `HTTP ${agent.status}`);
  if (agent.ok) {
    const ov = await call(agent, 'GET', '/api/clubs/communication/overview');
    check('Agent /api/clubs/communication/overview', ov.status === 200, `HTTP ${ov.status}`);

    const s403 = await call(agent, 'GET', '/api/students');
    check('Agent RBAC blocked from /api/students (403)', s403.status === 403, `HTTP ${s403.status}`);

    const r403 = await call(agent, 'GET', '/api/admin/roles-permissions/data');
    check('Agent RBAC blocked from RBAC Matrix (403)', r403.status === 403, `HTTP ${r403.status}`);
  }

  const passed = checks.filter((c) => c.ok).length;
  const failed = checks.filter((c) => !c.ok).length;
  console.log(`\n=== SMOKE CHECK: ${passed} PASSED, ${failed} FAILED (Total ${checks.length}) ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('SMOKE CHECK FATAL:', err);
  process.exit(1);
});
