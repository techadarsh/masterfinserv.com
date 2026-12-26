// What pm2 runs. Reads shared/.env at every start, then starts the Next standalone server on 127.0.0.1 only.
/* eslint-disable @typescript-eslint/no-require-imports -- plain Node scripts, run without a build */
'use strict'
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { parseEnv } = require('node:util')

const root = process.env.MFS_ROOT || '/var/www/masterfinserv'
// The file wins over whatever the shell that ran pm2 had set (for example another product's DATABASE_URL).
Object.assign(process.env, parseEnv(readFileSync(path.join(root, 'shared', '.env'), 'utf8')))
process.env.NODE_ENV = 'production'
process.env.PORT ||= '3400'
process.env.HOSTNAME = '127.0.0.1'
process.env.MEDIA_DIR ||= path.join(root, 'shared', 'media')

import(pathToFileURL(path.join(__dirname, '..', '.next', 'standalone', 'server.js')).href).catch((error) => {
  console.error(error)
  process.exit(1)
})
