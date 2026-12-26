# Secure documents: collecting a customer's file and handing it to lenders

Identity papers and bank statements are the most sensitive data this business holds. Every choice below assumes that links get forwarded, that a staff password will leak one day, and that a database dump may be stolen.

## Flow
1. Staff open a lead and press **Ask for documents**. The checklist comes from the settings for the customer's type of work and can be adjusted. The panel makes a link and a WhatsApp message.
2. The customer opens the link, confirms the mobile number on the lead, fills in the details, uploads the files, ticks consent and submits.
3. On submit the lead moves to **Documents**, the customer link closes, and a **lender link** with its own access code is made automatically.
4. Staff send the link in one message and the code in another (two buttons). For each extra bank they make another link, named after that bank, so that each can be traced and switched off alone.
5. The bank officer enters the code, name, bank and official email, then views the details and downloads single files or one ZIP.

## Links
- Format: `https://masterfinserv.com/documents/MFS-7K2QX9#<secret>` and `https://masterfinserv.com/lender/MFS-4H9TR2#<secret>`. The reference is random, readable and useless alone.
- The secret (256 bit) sits after `#`, so it never reaches nginx logs, link previews, analytics or referrers. The page posts it once and gets a short session cookie (`HttpOnly`, `Secure`, `SameSite=Strict`, limited to that path, 30 minutes idle, 4 hours in total).
- Only a SHA-256 of the secret is used for lookup. A copy encrypted with the documents key lets staff copy the link again.
- Customer link: 7 days, one submission. Staff can reopen it for missing papers; earlier files stay unless replaced.
- Lender link: 7 days by default (1 to 30), 8-character code without look-alike letters, optional download limit. Extending, switching off and a new code are one tap each.
- Second factor: customer types the full mobile number from the lead; lender types the code. 5 wrong tries lock the link for staff to reopen, on top of a limit per IP. Every failure gives the same answer and takes the same time, whether the link is wrong, expired, locked or switched off.
- The customer side is write-only. It shows which steps and files are done, never the content.

## What is collected
Details: full name, father's name, mother's name, Aadhaar-registered mobile, marital status, highest qualification, present home rented or owned, at this address since, personal email, official email, mobile, current work experience, total work experience, years in current city, current address with PIN code, permanent address (same-as tick), office address with PIN code, loan amount, tenure.

Files, salaried: PAN, Aadhaar, salary slips for the last 3 months, bank statement for the last 6 months, current address proof. For business owners and doctors the salary slips are replaced by ITR (2 years) and GST or registration proof. The lists, labels and limits are editable in **Settings > Document settings**.

The Aadhaar **number** is never typed or stored as text. The page asks for a **masked Aadhaar** (first 8 digits hidden) with a link to UIDAI's download page, and accepts a full copy only if the customer uploads one. No OTP, card data or bank login, ever; the page says so. If a PDF has a password, the customer may type it in a field next to that file; it is stored encrypted and shown to the lender with the file.

## Storage
- Files are encrypted with AES-256-GCM, a fresh data key per file, wrapped by `DOCUMENTS_KEY` (32 bytes, in `.env` only, with an id so that it can be rotated). They live in `DOCUMENTS_DIR`, a separate volume, never in `media`, under random names. The original name is encrypted too.
- The details form is one encrypted JSON value. No names, addresses or parents' names in clear text in the new tables.
- Accepts PDF, JPG, PNG, WebP and HEIC, decided from the content and not the name. 10 MB a file, limits per type and per request. Nothing is parsed, resized or previewed on the server. SVG, HTML, archives and Office files are refused.
- Files pass through in small pieces, in and out, so many large transfers fit in the app's memory. On the way out the whole file is checked first, then sent. One link takes at most 8 uploads at the same moment, and files on their way count when the free disk space is checked.
- nginx keeps papers on their way in memory (`location /documents/` in its site file) and never writes them to its own disk.
- Lenders get the original bytes: their fraud checks reject altered statements.
- Files are always sent as attachments with `nosniff`, `no-store` and a sandboxed CSP.

## Who sees what
| | admin | staff given the lead | other staff | editor |
|---|---|---|---|---|
| Ask for documents, see progress | yes | yes | no | no |
| See details and files, make or copy lender links | yes | yes | no | no |
| Delete files, change document settings | yes | no | no | no |

Opening details, files or lender links in the panel needs an **authenticator app code** (TOTP), asked again after 8 hours, with one-time recovery codes. Admins can reset a colleague; a server command resets the last admin.

Every link creation, open, wrong try, view, download, extension, switch-off and deletion is written to an append-only log with time, person, bank, IP and file type. Staff see it on the lead as a plain timeline. It never holds secrets, codes or document content.

## End of life
Files and details are deleted 90 days after a lead is disbursed or closed, and 180 days after upload at the latest (both editable). Customer withdrawal or deleting the lead removes them at once, with all links. The log stays 24 months without personal details. The cron does this, deletes unfinished uploads after 14 days, and reports failures in `/api/health` for the owner. The privacy policy says the same.

## Pages
`/documents/*` and `/lender/*`: no analytics, no third-party requests, `noindex`, `Referrer-Policy: no-referrer`, not in the sitemap or robots.txt, their own strict CSP. Same design as the site, made for a phone: one step per screen, camera or file, a real progress bar, retry of one failed file, clear state after a break.

## Out of scope, and said openly
No virus scan (files are only ever sent as attachments; the lender page says to scan). No SMS OTP (needs a paid, registered sender). A bank officer who downloads a file can still forward it: we can trace and cut the link, not the copy.

## Decided while building
- **Setting up the authenticator is guarded too.** The first admin sets it up freely, once in the life of the site: switching off or deleting that admin does not make the next one "the first". Everyone else needs a one-time code (48 hours) from an admin, or from the server command. Otherwise a leaked password could register its own phone.
- **Handing a lead on.** Once documents were asked for, only an admin or the person who has the lead can give it to someone else. Otherwise any staff member could take the lead and read the papers.
- The WhatsApp buttons open the app directly (`whatsapp://`), not `wa.me`: that address would carry the secret through a web server and the browser history. Copy buttons stand beside them.
- A customer link that was switched off stays dead; asking again makes a new one. A locked customer link is unlocked with the same link, a locked lender link gets a new code. Switching a lender link off needs no authenticator code, because speed matters more there.
- Papers of a second round stay invisible to lenders until the customer sends them.
- The keeping times in the settings can be shortened, never made longer than the privacy policy promises.
- A wrong try counts only when the link itself is right, so nobody can lock a link by knowing its reference.
- `/api/health` stays 200 and says `"documents":"attention"`: a 503 would make `update.sh` roll back, which cannot help.
- Text answers take English and Hindi letters, because those are the ones the PDF can print, and refuse a real Aadhaar number.
- Backups hold the encrypted files, never the key. Deleted papers can stay in backups for up to 14 days.
- Not offered on Vercel: the files need a disk that stays.
