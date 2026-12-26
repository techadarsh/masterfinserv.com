import { randomBytes } from 'node:crypto'
import { LOGO_PATH } from '@/components/brand/Logo'
import type { DetailSection } from './describe'
import { html, trusted, type Html } from './html'
import { SITE_NAME } from './policy'

/**
 * The bank officer's page. Ready HTML and a little old-fashioned script instead of React: it has to work in whatever
 * browser a branch computer has, load at once, and ask no other server for anything.
 */
const STYLE = `
@font-face{font-family:Anek;src:url(/fonts/anek-latin.woff2) format("woff2");font-weight:100 800;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:#101b3b;font:17px/1.55 Anek,"Segoe UI",Arial,"Nirmala UI",sans-serif}
.bar{border-bottom:1px solid #c3cfea}
.wrap{max-width:940px;margin:0 auto;padding:0 16px}
.bar .wrap{display:flex;justify-content:space-between;align-items:center;min-height:68px}
.brand{color:#0b2a9b;font-size:21px;font-weight:760;letter-spacing:-.01em;white-space:nowrap}
.brand svg{width:30px;height:30px;vertical-align:-8px;margin-right:9px}
main.wrap{padding-top:40px;padding-bottom:64px}
main:focus{outline:0}
h1,h2{color:#071a5e;line-height:1.15;margin:0;font-weight:740}
h1{font-size:34px}
h2{font-size:23px;margin:40px 0 10px}
p{margin:12px 0;max-width:640px}
a{color:#0b2a9b;font-weight:600}
a:focus,button:focus,input:focus{outline:3px solid #0b2a9b;outline-offset:2px}
label{display:block;margin:20px 0 6px;color:#071a5e;font-weight:600}
input{display:block;width:100%;height:52px;padding:0 14px;border:1px solid #6f7fa8;border-radius:4px;background:#fff;color:#101b3b;font:inherit}
input[aria-invalid=true]{border-color:#b3261e;box-shadow:inset 0 0 0 1px #b3261e}
.code{font-size:22px;letter-spacing:.12em;text-transform:uppercase}
.hint{display:block;margin-top:5px;color:#4a5678;font-size:15px}
.error{display:block;margin-top:5px;color:#b3261e;font-size:15px;font-weight:600}
.star{color:#b3261e}
.form{max-width:480px}
.button{display:inline-block;min-height:52px;padding:14px 24px;border:0;border-radius:4px;background:#0b2a9b;color:#fff;font:inherit;font-weight:700;line-height:24px;text-align:center;text-decoration:none;cursor:pointer}
.button:hover{background:#071a5e}
.button[disabled]{opacity:.7}
.plain{min-height:44px;padding:0;border:0;background:none;color:#0b2a9b;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
.form .button{width:100%;margin-top:28px}
.note{border-left:4px solid #0b2a9b;background:#e7eefc;padding:14px 18px;margin:24px 0;max-width:640px}
.note p{margin:0}
.bad{border-color:#b3261e;background:#fff;box-shadow:inset 0 0 0 1px #c3cfea}
.bad p{color:#b3261e;font-weight:600}
.lead{font-size:19px;color:#4a5678}
.actions{margin:24px 0 8px}
.actions .button{margin:0 14px 12px 0}
.light{background:#fff;color:#0b2a9b;box-shadow:inset 0 0 0 2px #0b2a9b}
.light:hover{background:#e7eefc}
table{width:100%;border-collapse:collapse;border-top:2px solid #071a5e}
th,td{padding:11px 16px 11px 0;border-bottom:1px solid #c3cfea;text-align:left;vertical-align:top;font-weight:400}
th{width:34%;color:#4a5678}
td{white-space:pre-line;word-wrap:break-word;overflow-wrap:anywhere}
.files th{width:auto;color:#101b3b;font-weight:600}
.files th small{display:block;color:#4a5678;font-size:15px;font-weight:400}
.files td{width:150px;padding-right:0;text-align:right;white-space:nowrap}
.ref{white-space:nowrap}
.files .get{display:inline-block;min-height:44px;line-height:44px;margin:-8px 0}
.pass{display:inline-block;margin-top:4px;padding:1px 9px;background:#e7eefc;font-family:Consolas,"Courier New",monospace;font-size:16px;word-break:break-all}
[hidden]{display:none}
@media(max-width:640px){h1{font-size:28px}main.wrap{padding-top:28px}.details th,.details td{display:block;width:auto;border:0;padding:0}.details th{padding-top:10px;font-size:15px}.details td{padding-bottom:10px;border-bottom:1px solid #c3cfea}.actions .button{display:block;width:100%}.files td{width:96px;padding-right:0}}
@media print{.bar,.actions,.files td,.noprint{display:none}}
`

const page = (title: string, body: Html, script = ''): Response => {
  const nonce = randomBytes(16).toString('base64')
  const doc = html`<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${title} | ${SITE_NAME}</title>
<link rel="icon" href="/favicon.ico">
<style nonce="${nonce}">${trusted(STYLE)}</style>
</head>
<body>
<header class="bar"><div class="wrap"><span class="brand"><svg viewBox="4 4 56 56" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO_PATH}"/></svg>${SITE_NAME}</span></div></header>
<main class="wrap" id="main" tabindex="-1">${body}</main>
${script ? html`<script nonce="${nonce}">${trusted(script)}</script>` : ''}
</body>
</html>`
  return new Response(doc.text, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': [
        "default-src 'none'", `script-src 'nonce-${nonce}'`, `style-src 'nonce-${nonce}'`, "font-src 'self'", "img-src 'self'", "connect-src 'self'",
        "form-action 'none'", "frame-ancestors 'none'", "base-uri 'none'",
      ].join('; '),
    },
  })
}

/** ES5 only. Takes the secret out of the address at once and keeps it for this tab, in case the page is closed after a pause. */
const SIGN_IN = `
(function () {
  var KEY = 'mfs' + location.pathname
  var form = document.getElementById('form'), message = document.getElementById('message'), button = document.getElementById('send')
  var secret = location.hash.slice(1), again = false
  try {
    if (secret) sessionStorage.setItem(KEY, secret)
    else { secret = sessionStorage.getItem(KEY) || ''; again = sessionStorage.getItem(KEY + 'in') === '1' }
    if (location.hash) history.replaceState(null, '', location.pathname)
  } catch (e) {}
  function say(text) {
    message.firstChild.textContent = text
    message.hidden = false
    message.focus()
  }
  if (!secret) {
    var closed = false
    try { closed = sessionStorage.getItem(KEY + 'out') === '1' } catch (e) {}
    say(closed ? 'The file is closed on this computer. To open it again, use the link from the message.' : 'This link is not complete. Please open the full link from the message again, or ask the sender for a new one.')
    return
  }
  form.hidden = false
  if (again) say('For safety the page was closed after a pause. Please enter the code again.')
  function mark(name, text) {
    var input = form.elements[name], error = document.getElementById(name + '-error')
    error.textContent = text || ''
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid')
    return !!text
  }
  form.onsubmit = function () {
    var v = function (name) { return form.elements[name].value.replace(/^\\s+|\\s+$/g, '') }
    var bad = []
    if (mark('code', v('code').replace(/[^A-Za-z0-9]/g, '').length === 8 ? '' : 'The code has 8 letters and digits.')) bad.push('code')
    if (mark('name', v('name').length > 1 ? '' : 'Please write your name.')) bad.push('name')
    if (mark('bank', v('bank').length > 1 ? '' : 'Please write the name of your bank.')) bad.push('bank')
    if (mark('email', /^[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}$/.test(v('email')) ? '' : 'Please write your official email.')) bad.push('email')
    if (bad.length) { form.elements[bad[0]].focus(); return false }
    message.hidden = true
    button.disabled = true
    button.firstChild.data = 'Opening'
    var x = new XMLHttpRequest()
    x.open('POST', location.pathname + '/open')
    x.setRequestHeader('Content-Type', 'application/json')
    x.setRequestHeader('X-Requested-With', 'documents')
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return
      if (x.status === 200) {
        try { sessionStorage.setItem(KEY + 'in', '1') } catch (e) {}
        location.reload()
        return
      }
      button.disabled = false
      button.firstChild.data = 'Open the documents'
      var text = ''
      try { text = JSON.parse(x.responseText).message } catch (e) {}
      say(text || 'No connection. Please check the internet and try again.')
    }
    x.send(JSON.stringify({ secret: secret, code: v('code'), name: v('name'), bank: v('bank'), email: v('email') }))
    return false
  }
})()`

const field = (name: string, label: string, hint: string, extra: string) => html`
<label for="${name}">${label}<span class="star" aria-hidden="true"> *</span></label>
<input id="${name}" name="${name}" required aria-describedby="${name}-error ${name}-hint" ${trusted(extra)}>
<span class="error" id="${name}-error"></span>${hint ? html`<span class="hint" id="${name}-hint">${hint}</span>` : html`<span id="${name}-hint"></span>`}`

export const signInPage = (): Response =>
  page(
    'Documents for a loan application',
    html`<h1>Documents for a loan application</h1>
<p class="lead">${SITE_NAME}, a loan facilitator (DSA), has shared a customer's file with you.</p>
<div id="message" class="note bad" role="alert" tabindex="-1" hidden><p></p></div>
<noscript><div class="note bad"><p>Please switch on JavaScript in this browser to open the documents.</p></div></noscript>
<form id="form" class="form" action="#" novalidate hidden>
<p class="hint"><span class="star">*</span> means you must fill it in.</p>
${field('code', 'Access code', 'It came in a separate message, for example ABCD-2345.', 'class="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12"')}
${field('name', 'Your name', '', 'autocomplete="name" maxlength="80"')}
${field('bank', 'Bank or lender', '', 'autocomplete="organization" maxlength="80"')}
${field('email', 'Your official email', '', 'type="email" autocomplete="email" maxlength="120"')}
<button class="button" id="send" type="submit">Open the documents</button>
<p class="hint">Your name, bank, email and internet address are recorded each time you open or download something, to protect the customer.</p>
</form>`,
    SIGN_IN,
  )

const SIGN_OUT = `
document.getElementById('leave').onclick = function () {
  var x = new XMLHttpRequest()
  x.open('POST', location.pathname + '/leave')
  x.setRequestHeader('X-Requested-With', 'documents')
  x.onreadystatechange = function () {
    if (x.readyState !== 4) return
    try { sessionStorage.clear(); sessionStorage.setItem('mfs' + location.pathname + 'out', '1') } catch (e) {}
    location.reload()
  }
  x.send()
}`

export type LenderView = {
  ref: string
  base: string
  sentAt: string
  until: string
  left: number | null
  sections: DetailSection[]
  files: { id: number; name: string; label: string; size: string; password: string | null }[]
  /** The customer is sending more papers right now. */
  moreComing: boolean
}

export const filePage = (v: LenderView): Response => {
  const open = v.left === null || v.left > 0
  return page(
    `Application ${v.ref}`,
    html`<h1>Loan application <span class="ref">${v.ref}</span></h1>
<p class="lead">Sent by the customer on ${v.sentAt}. This link works until ${v.until}.</p>
${v.moreComing && html`<div class="note"><p>We have asked the customer for more papers. They will appear here when the customer sends them.</p></div>`}
${open
      ? html`<div class="actions"><a class="button" href="${v.base}/all.zip">Download everything (ZIP)</a><a class="button light" href="${v.base}/details.pdf">Details as PDF</a></div>
${v.left !== null && html`<p class="noprint">Downloads left on this link: ${v.left}. The ZIP counts as one.</p>`}`
      : html`<div class="note bad"><p>All downloads of this link are used. Please ask ${SITE_NAME} for more.</p></div>`}
<h2>Documents</h2>
<table class="files"><tbody>${v.files.map((f) => html`<tr><th scope="row">${f.label}<small>${f.name}, ${f.size}</small>${f.password && html`<small>Opens with this password: <span class="pass">${f.password}</span></small>`}</th>
<td>${open && html`<a class="get" href="${v.base}/files/${f.id}" aria-label="Download ${f.name}">Download</a>`}</td></tr>`)}</tbody></table>
<p class="hint noprint">These are the customer's own files, exactly as they were sent. We do not scan them: please run your virus scan before you open them.</p>
${v.sections.map((s) => html`<h2>${s.title}</h2><table class="details"><tbody>${s.rows.map(([label, value]) => html`<tr><th scope="row">${label}</th><td>${value}</td></tr>`)}</tbody></table>`)}
<div class="note"><p>Use this file only for this customer's loan application. Do not forward the link, the code or the papers to anyone outside your bank.</p></div>
<p class="noprint"><button class="plain" id="leave" type="button">Close this file on this computer</button></p>`,
    SIGN_OUT,
  )
}

export const messagePage = (title: string, text: string): Response => page(title, html`<h1>${title}</h1><p class="lead">${text}</p>`)
