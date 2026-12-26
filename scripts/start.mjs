// Runs the production build on this machine. The standalone server changes folder, so paths are made absolute first.
import { existsSync } from 'node:fs'
import path from 'node:path'

if (existsSync('.env')) process.loadEnvFile('.env')
process.env.NODE_ENV = 'production'
process.env.PORT ||= '3100'
process.env.HOSTNAME = process.env.HOST || '0.0.0.0'
process.env.MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || 'media')
process.env.DOCUMENTS_DIR = path.resolve(process.env.DOCUMENTS_DIR || 'private-documents')
await import('../.next/standalone/server.js')
