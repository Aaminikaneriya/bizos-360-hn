import fs from 'node:fs'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'

if (fs.existsSync('.env.local') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env.local')
}

import { AdminConfigModel } from '../lib/models/admin-config'

/**
 * Non-destructive Super Admin credential recovery script.
 * Does NOT delete any users, workspaces, subscriptions, or logs.
 *
 * Usage:
 *   - Rotate password in MongoDB (bcrypt hashed):
 *       $env:NEW_ADMIN_PASSWORD="YourStrongPassword123!"
 *       npx tsx scripts/reset-admin-password.ts
 *
 *   - Optionally also update owner email:
 *       $env:NEW_ADMIN_EMAIL="you@company.com"
 *       $env:NEW_ADMIN_PASSWORD="YourStrongPassword123!"
 *       npx tsx scripts/reset-admin-password.ts
 *
 *   - Clear DB password override so login falls back to SUPER_ADMIN_PASSWORD env var:
 *       $env:CLEAR_DB_PASSWORD="1"
 *       npx tsx scripts/reset-admin-password.ts
 */
async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Add it to .env.local or pass it in the environment.')
  }

  const newPassword = process.env.NEW_ADMIN_PASSWORD
  const newEmail = process.env.NEW_ADMIN_EMAIL?.trim().toLowerCase()
  const clearDbPassword = process.env.CLEAR_DB_PASSWORD === '1'

  if (!newPassword && !newEmail && !clearDbPassword) {
    throw new Error(
      'Provide NEW_ADMIN_PASSWORD (min 8 chars), NEW_ADMIN_EMAIL, or CLEAR_DB_PASSWORD=1.',
    )
  }

  if (newPassword && newPassword.length < 8) {
    throw new Error('NEW_ADMIN_PASSWORD must be at least 8 characters long.')
  }

  await mongoose.connect(uri)
  try {
    let cfg = await AdminConfigModel.findOne({ key: 'singleton' }).select('+passwordHash')
    if (!cfg) {
      cfg = await AdminConfigModel.create({ key: 'singleton' })
    }

    if (newEmail) {
      if (!newEmail.includes('@')) {
        throw new Error('NEW_ADMIN_EMAIL must be a valid email address.')
      }
      cfg.ownerEmail = newEmail
    }

    if (clearDbPassword) {
      cfg.passwordHash = ''
      // Revoke existing sessions on credential reset
      cfg.sessions = cfg.sessions.map((s: { sessionId: string; device: string; location: string; ipAddress: string; lastSeenAt: Date; revoked: boolean }) => ({
        ...s,
        revoked: true,
      }))
    } else if (newPassword) {
      cfg.passwordHash = await bcrypt.hash(newPassword, 12)
      cfg.sessions = cfg.sessions.map((s: { sessionId: string; device: string; location: string; ipAddress: string; lastSeenAt: Date; revoked: boolean }) => ({
        ...s,
        revoked: true,
      }))
    }

    await cfg.save()

    console.log('Super Admin config updated (no business records modified):', {
      ownerEmail: cfg.ownerEmail,
      credentialMode: cfg.passwordHash ? 'database_bcrypt_hash' : 'env_SUPER_ADMIN_PASSWORD',
      sessionsRevoked: Boolean(clearDbPassword || newPassword),
    })
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
