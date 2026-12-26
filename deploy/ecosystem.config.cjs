// pm2 settings for this app only. Used by deploy.sh: pm2 startOrReload ecosystem.config.cjs --only masterfinserv
/* eslint-disable @typescript-eslint/no-require-imports -- plain Node scripts, run without a build */
'use strict'
const path = require('node:path')

const root = process.env.APP_ROOT || '/var/www/masterfinserv'

module.exports = {
  apps: [
    {
      name: 'masterfinserv',
      // Goes through the `current` link, so a restart always starts the current release.
      script: path.join(root, 'current', 'deploy', 'server.cjs'),
      cwd: root,
      interpreter: process.env.MFS_NODE || 'node',
      node_args: '--no-deprecation --max-old-space-size=512',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '700M',
      min_uptime: '20s',
      max_restarts: 10,
      restart_delay: 3000,
      kill_timeout: 8000,
      time: true,
      env: { NODE_ENV: 'production', MFS_ROOT: root },
    },
  ],
}
