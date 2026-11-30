// keonshu.com/docs — a private page of links to documents.
// The repo is public, so nothing secret lives here. Set these in Vercel env vars:
//   DOCS_PASSWORD  the password (any username works at the prompt)
//   DOCS           one document per line:  Title | https://link | optional note
const crypto = require("crypto");

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const safeEqual = (a, b) => {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

function parseDocs(raw) {
  return String(raw || "")
    .split(/\r?\n|\\n/)
    .map((line) => line.split("|").map((p) => p.trim()))
    .filter(([title, url]) => title && /^https?:\/\//i.test(url || ""))
    .map(([title, url, note]) => ({ title, url, note: note || "" }));
}

module.exports = (req, res) => {
  const password = process.env.DOCS_PASSWORD;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");

  if (!password) {
    res.statusCode = 503;
    return res.end("DOCS_PASSWORD is not set.");
  }

  const header = req.headers.authorization || "";
  const given = header.startsWith("Basic ")
    ? Buffer.from(header.slice(6), "base64").toString().split(":").slice(1).join(":")
    : "";

  if (!given || !safeEqual(given, password)) {
    res.statusCode = 401;
    res.setHeader("WWW-Authenticate", 'Basic realm="Keon Docs", charset="UTF-8"');
    return res.end("Password required.");
  }

  const docs = parseDocs(process.env.DOCS);
  const cards = docs.length
    ? docs
        .map(
          (d) => `<a class="card" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">
  <strong>${esc(d.title)}</strong>
  ${d.note ? `<span class="note">${esc(d.note)}</span>` : ""}
  <span class="host">${esc(new URL(d.url).hostname)}</span>
</a>`
        )
        .join("\n")
    : `<p class="empty">No documents yet. Add lines to the DOCS env var in Vercel.</p>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Docs · Keon</title>
<style>
  body{margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0f1424;color:#e6e8f0}
  main{max-width:960px;margin:0 auto;padding:32px 16px}
  h1{margin:0 0 24px;font-size:28px}
  input{width:100%;box-sizing:border-box;padding:12px 14px;margin-bottom:20px;border-radius:10px;border:1px solid #2c3552;background:#171d31;color:inherit;font-size:16px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
  .card{display:flex;flex-direction:column;gap:6px;padding:18px;border-radius:14px;background:#171d31;border:1px solid #2c3552;color:inherit;text-decoration:none}
  .card:hover,.card:focus{border-color:#6b7cff}
  .card strong{font-size:17px}
  .note{color:#b5bad0;font-size:14px}
  .host{color:#7f88a8;font-size:12px;margin-top:auto}
  .empty{color:#b5bad0}
</style></head>
<body><main>
<h1>Docs</h1>
<input id="q" type="search" placeholder="Filter…" autocomplete="off">
<div class="grid" id="grid">
${cards}
</div>
</main>
<script>
  const q=document.getElementById('q');
  q.addEventListener('input',()=>{const t=q.value.toLowerCase();
    document.querySelectorAll('.card').forEach(c=>{c.style.display=c.textContent.toLowerCase().includes(t)?'':'none'})});
</script>
</body></html>`);
};
