// The standalone server does not carry static files, and Next copies .env into it. Fix both after each build.
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs'

const out = '.next/standalone'
if (existsSync(out)) {
  for (const file of readdirSync(out)) if (file.startsWith('.env')) rmSync(`${out}/${file}`)
  cpSync('.next/static', `${out}/.next/static`, { recursive: true })
  if (existsSync('public')) cpSync('public', `${out}/public`, { recursive: true })
}
