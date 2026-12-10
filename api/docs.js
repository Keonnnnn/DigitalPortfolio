// keonshu.com/docs — a private page of links to documents.
// The repo is public, so nothing secret lives here. Set these in Vercel env vars:
//   DOCS_PASSWORD  the password
//   DOCS           one document per line:  Title | https://link | optional note
//   DOCS_EXTRA     optional, same format; appended after DOCS (lets you add cards without rewriting DOCS)
//   DOCS_EXTRA_2, DOCS_EXTRA_3, ...  optional, same format; appended in number order
const crypto = require("crypto");

const COOKIE = "docs_session";
const ONE_YEAR = 60 * 60 * 24 * 365;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const safeEqual = (a, b) => {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};

// Session token derived from the password: changing DOCS_PASSWORD logs every device out.
const sessionToken = (password) => crypto.createHmac("sha256", password).update("keon-docs-session").digest("hex");

function getCookie(req, name) {
  const match = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(name + "="));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

async function readPassword(req) {
  if (req.body && typeof req.body === "object") return req.body.password || "";
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) {
    for await (const chunk of req) raw += chunk;
  }
  return new URLSearchParams(raw).get("password") || "";
}

function parseDocs(raw) {
  return String(raw || "")
    .split(/\r?\n|\\n/)
    .map((line) => line.split("|").map((p) => p.trim()))
    .filter(([title, url]) => title && /^https?:\/\//i.test(url || ""))
    .map(([title, url, note]) => ({ title, url, note: note || "" }));
}

const BASE_CSS = `
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1a1a2e;
    background:radial-gradient(1200px 400px at 50% -10%,#ece9f7 0%,#f6f6f7 60%) ,#f6f6f7}
  .logo{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;
    background:linear-gradient(135deg,#5b5fdc,#8a4fc9);box-shadow:0 6px 16px rgba(110,80,210,.35)}
  .logo span{display:block;height:2px;background:#fff;border-radius:2px;margin:2px 0}
  .btn{width:100%;padding:14px;border:0;border-radius:999px;color:#fff;font-size:15px;font-weight:600;cursor:pointer;
    background:linear-gradient(90deg,#5b5fdc,#8a4fc9);box-shadow:0 8px 20px rgba(110,80,210,.3)}
  .btn:hover{filter:brightness(1.05)}
  input{width:100%;padding:13px 14px;border-radius:10px;border:1px solid #d9d9e3;background:#fff;color:inherit;font-size:16px;outline:none}
  input:focus{border-color:#6b5fdc;box-shadow:0 0 0 3px rgba(107,95,220,.15)}
`;

const LOGO = `<div class="logo"><div style="width:14px"><span></span><span></span><span style="width:60%"></span></div></div>`;

const page = (title, body, extraCss = "") => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${title}</title>
<style>${BASE_CSS}${extraCss}</style></head>
<body>${body}</body></html>`;

function loginPage(error) {
  return page(
    "Log in · Docs",
    `<main class="wrap"><form class="card" method="POST" action="/docs">
  ${LOGO}
  <h1>Welcome back</h1>
  <p class="sub">Log in to Docs.</p>
  <label for="pw">Password</label>
  <input id="pw" name="password" type="password" autocomplete="current-password" autofocus required>
  ${error ? `<p class="err">Wrong password. Try again.</p>` : ""}
  <button class="btn" type="submit">Log in</button>
</form></main>`,
    `
  .wrap{min-height:100vh;display:grid;place-items:center;padding:24px}
  .card{width:100%;max-width:400px;background:#fff;border-radius:20px;padding:32px;box-shadow:0 20px 50px rgba(30,30,60,.08)}
  h1{margin:24px 0 8px;font-size:24px}
  .sub{margin:0 0 28px;color:#6b6b7b;font-size:15px}
  label{display:block;font-size:13px;font-weight:600;margin-bottom:8px}
  .err{color:#c0392b;font-size:13px;margin:10px 0 0}
  .btn{margin-top:28px}
`
  );
}

function docsPage(docs) {
  const cards = docs.length
    ? docs
        .map(
          (d) => `<a class="doc" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">
  <strong>${esc(d.title)}</strong>
  ${d.note ? `<span class="note">${esc(d.note)}</span>` : ""}
  <span class="host">${esc(new URL(d.url).hostname)}</span>
</a>`
        )
        .join("\n")
    : `<p class="empty">No documents yet. Add lines to the DOCS env var in Vercel, then redeploy.</p>`;

  return page(
    "Docs · Keon",
    `<main>
<header>${LOGO}<h1>Docs</h1><form method="POST" action="/docs?logout=1"><button class="out">Log out</button></form></header>
<input id="q" type="search" placeholder="Filter…" autocomplete="off">
<div class="grid">${cards}</div>
</main>
<script>
  const q=document.getElementById('q');
  q.addEventListener('input',()=>{const t=q.value.toLowerCase();
    document.querySelectorAll('.doc').forEach(c=>{c.style.display=c.textContent.toLowerCase().includes(t)?'':'none'})});
</script>`,
    `
  main{max-width:960px;margin:0 auto;padding:32px 16px}
  header{display:flex;align-items:center;gap:14px;margin-bottom:24px}
  header h1{margin:0;font-size:26px;flex:1}
  .out{background:none;border:1px solid #d9d9e3;border-radius:999px;padding:8px 14px;color:#6b6b7b;cursor:pointer}
  #q{margin-bottom:20px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
  .doc{display:flex;flex-direction:column;gap:6px;padding:18px;border-radius:16px;background:#fff;color:inherit;text-decoration:none;
    border:1px solid #ececf2;box-shadow:0 6px 20px rgba(30,30,60,.05);transition:transform .1s,border-color .1s}
  .doc:hover,.doc:focus{border-color:#8a7fe6;transform:translateY(-1px)}
  .doc strong{font-size:17px}
  .note{color:#6b6b7b;font-size:14px}
  .host{color:#9a9aab;font-size:12px;margin-top:auto}
  .empty{color:#6b6b7b}
`
  );
}

module.exports = async (req, res) => {
  const password = process.env.DOCS_PASSWORD;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Content-Type", "text/html; charset=utf-8");

  if (!password) {
    res.statusCode = 503;
    return res.end("DOCS_PASSWORD is not set.");
  }

  const token = sessionToken(password);
  const cookieBase = `${COOKIE}=; Path=/docs; HttpOnly; Secure; SameSite=Lax`;

  if (req.method === "POST") {
    if ((req.url || "").includes("logout=1")) {
      res.setHeader("Set-Cookie", `${cookieBase}; Max-Age=0`);
    } else {
      const given = await readPassword(req);
      if (!given || !safeEqual(given, password)) {
        res.statusCode = 401;
        return res.end(loginPage(true));
      }
      res.setHeader("Set-Cookie", cookieBase.replace(`${COOKIE}=`, `${COOKIE}=${token}`) + `; Max-Age=${ONE_YEAR}`);
    }
    res.statusCode = 303;
    res.setHeader("Location", "/docs");
    return res.end();
  }

  if (!safeEqual(getCookie(req, COOKIE), token)) {
    res.statusCode = 401;
    return res.end(loginPage(false));
  }

  const extraKeys = Object.keys(process.env)
    .filter((k) => /^DOCS_EXTRA(_\d+)?$/.test(k))
    .sort((a, b) => (Number(a.split("_")[2]) || 1) - (Number(b.split("_")[2]) || 1));
  res.end(docsPage(parseDocs([process.env.DOCS, ...extraKeys.map((k) => process.env[k])].filter(Boolean).join("\n"))));
};
