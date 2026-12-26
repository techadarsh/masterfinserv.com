// node env-run.cjs <env file> <command...>: runs a command with the file's values. The file wins over the shell.
/* eslint-disable @typescript-eslint/no-require-imports -- plain Node scripts, run without a build */
'use strict'
const { readFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { parseEnv } = require('node:util')

const [file, command, ...args] = process.argv.slice(2)
const env = { ...process.env, ...parseEnv(readFileSync(file, 'utf8')) }
if (process.env.MFS_SITE_URL) env.SITE_URL = process.env.MFS_SITE_URL
const result = spawnSync(command, args, { stdio: 'inherit', env })
if (result.error) console.error(result.error.message)
process.exit(result.status ?? 1)
