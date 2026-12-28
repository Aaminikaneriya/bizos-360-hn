import type mongoose from 'mongoose'
import { Resend } from 'resend'
import { EmailLogModel } from '@/lib/models/email-log'

export type EmailSendResult = {
  sent: boolean
  configured: boolean
  devMode: boolean
  providerMessageId?: string
  devOtp?: string
  devToken?: string
  actionUrl?: string
  message: string
}

export function resolveAppBaseUrl(request?: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (request) {
    const origin = request.headers.get('origin') || new URL(request.url).origin
    if (origin) return origin.replace(/\/+$/, '')
  }
  return 'http://localhost:3000'
}

export function buildAuthActionUrl(
  purpose: 'verify_email' | 'reset_password',
  token: string,
  email: string,
  baseUrl?: string,
) {
  const cleanBase = (baseUrl || process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '')
  const actionPath = purpose === 'verify_email' ? '/verify-email' : '/reset-password'
  return `${cleanBase}${actionPath}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`
}

export function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function renderBizosEmailTemplate({
  preheader,
  eyebrow = 'BizOS 360',
  heading,
  body,
  highlight,
  ctaLabel,
  ctaUrl,
  footer,
}: {
  preheader?: string
  eyebrow?: string
  heading: string
  body: string
  highlight?: string
  ctaLabel?: string
  ctaUrl?: string
  footer?: string
}) {
  const safeUrl = ctaUrl ? escapeHtml(ctaUrl) : ''
  return `
    <div style="font-family: 'Manrope', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #f7f9f7; color: #202923;">
      ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>` : ''}
      <div style="background: #ffffff; border: 1px solid #e8ede9; border-radius: 16px; padding: 32px;">
        <p style="font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #7d6435; margin: 0 0 8px;">${escapeHtml(eyebrow)}</p>
        <h1 style="font-size: 22px; line-height: 1.3; margin: 0 0 12px; color: #202923;">${escapeHtml(heading)}</h1>
        <p style="font-size: 14px; line-height: 1.65; color: #546058; margin: 0 0 22px;">${escapeHtml(body)}</p>
        ${
          highlight
            ? `<div style="background: #eaf4ee; border-radius: 12px; padding: 14px 18px; margin: 0 0 22px; color: #236b50; font-size: 15px; font-weight: 600;">${escapeHtml(highlight)}</div>`
            : ''
        }
        ${
          ctaLabel && safeUrl
            ? `<div style="margin: 0 0 20px; text-align: left;">
                 <a href="${safeUrl}" style="display: inline-block; background: #236b50; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 22px; border-radius: 10px;">
                   ${escapeHtml(ctaLabel)}
                 </a>
               </div>`
            : ''
        }
        <p style="font-size: 12px; color: #737d76; margin: 20px 0 0; line-height: 1.5; border-top: 1px solid #e8ede9; padding-top: 14px;">
          ${escapeHtml(footer || 'You received this notification from BizOS 360. You can manage email alerts anytime in Settings → Notifications.')}
        </p>
      </div>
    </div>
  `
}

async function recordEmailLog(entry: {
  workspaceId?: mongoose.Types.ObjectId | string
  userId?: mongoose.Types.ObjectId | string
  to: string
  subject: string
  category: string
  eventType: string
  status: 'sent' | 'failed' | 'skipped'
  providerMessageId?: string
  error?: string
}) {
  try {
    await EmailLogModel.create({
      workspaceId: entry.workspaceId || undefined,
      userId: entry.userId || undefined,
      to: entry.to.toLowerCase(),
      subject: entry.subject.slice(0, 200),
      category: entry.category,
      eventType: entry.eventType,
      status: entry.status,
      providerMessageId: entry.providerMessageId || '',
      error: (entry.error || '').slice(0, 800),
    })
  } catch {
    // Email audit logging must never break primary flows
  }
}

export async function sendTransactionalEmail({
  to,
  subject,
  heading,
  body,
  highlight,
  ctaLabel,
  ctaPath,
  ctaUrl,
  eyebrow,
  footer,
  workspaceId,
  userId,
  category = 'system',
  eventType = 'general',
}: {
  to: string
  subject: string
  heading: string
  body: string
  highlight?: string
  ctaLabel?: string
  ctaPath?: string
  ctaUrl?: string
  eyebrow?: string
  footer?: string
  workspaceId?: mongoose.Types.ObjectId | string
  userId?: mongoose.Types.ObjectId | string
  category?: string
  eventType?: string
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'BizOS 360 <onboarding@resend.dev>'
  const baseUrl = resolveAppBaseUrl()
  const resolvedUrl = ctaUrl || (ctaPath ? `${baseUrl}${ctaPath.startsWith('/') ? '' : '/'}${ctaPath}` : undefined)

  if (!apiKey) {
    const isDev = process.env.NODE_ENV !== 'production'
    await recordEmailLog({
      workspaceId,
      userId,
      to,
      subject,
      category,
      eventType,
      status: 'skipped',
      error: 'RESEND_API_KEY is not configured',
    })
    return {
      sent: false,
      configured: false,
      devMode: isDev,
      actionUrl: resolvedUrl,
      message: 'Email service is not configured (RESEND_API_KEY is missing).',
    }
  }

  try {
    const resend = new Resend(apiKey)
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      html: renderBizosEmailTemplate({
        eyebrow,
        heading,
        body,
        highlight,
        ctaLabel,
        ctaUrl: resolvedUrl,
        footer,
      }),
    })

    if (error) {
      await recordEmailLog({
        workspaceId,
        userId,
        to,
        subject,
        category,
        eventType,
        status: 'failed',
        error: error.message,
      })
      return {
        sent: false,
        configured: true,
        devMode: false,
        message: `Resend delivery failed: ${error.message}`,
      }
    }

    await recordEmailLog({
      workspaceId,
      userId,
      to,
      subject,
      category,
      eventType,
      status: 'sent',
      providerMessageId: data?.id || '',
    })

    return {
      sent: true,
      configured: true,
      devMode: false,
      providerMessageId: data?.id || '',
      message: `Email sent to ${to}.`,
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Unexpected Resend transport error.'
    await recordEmailLog({
      workspaceId,
      userId,
      to,
      subject,
      category,
      eventType,
      status: 'failed',
      error: reason,
    })
    return {
      sent: false,
      configured: true,
      devMode: false,
      message: `Resend delivery failed: ${reason}`,
    }
  }
}

export async function sendAuthEmail({
  to,
  name,
  otp,
  token,
  purpose,
  appUrl,
}: {
  to: string
  name: string
  otp: string
  token: string
  purpose: 'verify_email' | 'reset_password'
  appUrl?: string
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'BizOS 360 <onboarding@resend.dev>'
  const actionUrl = buildAuthActionUrl(purpose, token, to, appUrl)

  const subject =
    purpose === 'verify_email' ? 'Verify your BizOS 360 account' : 'Reset your BizOS 360 password'
  const heading =
    purpose === 'verify_email' ? 'Verify your email address' : 'Reset your password'
  const buttonLabel =
    purpose === 'verify_email' ? 'Verify Email Address' : 'Reset Password'
  const intro =
    purpose === 'verify_email'
      ? `Hi ${name}, click the button below to verify your email and activate your BizOS 360 workspace, or enter the 6-digit verification code:`
      : `Hi ${name}, click the button below to reset your BizOS 360 password, or use the 6-digit recovery code:`
  const unconfiguredLabel = purpose === 'verify_email' ? 'Verification email' : 'Password reset email'

  if (!apiKey) {
    const isDev = process.env.NODE_ENV !== 'production'
    await recordEmailLog({
      to,
      subject,
      category: 'system',
      eventType: purpose,
      status: 'skipped',
      error: 'RESEND_API_KEY is not configured',
    })
    if (isDev) {
      console.info(
        `[BizOS Dev Email Notice] RESEND_API_KEY is not configured. ${purpose} link for ${to}: ${actionUrl} (OTP: ${otp})`,
      )
    }
    return {
      sent: false,
      configured: false,
      devMode: isDev,
      ...(isDev ? { devOtp: otp, devToken: token, actionUrl } : {}),
      message: isDev
        ? `Email delivery is not configured (RESEND_API_KEY is missing). ${unconfiguredLabel} was not sent; development details are shown below.`
        : `Email service is not configured (RESEND_API_KEY is missing). ${unconfiguredLabel} could not be sent.`,
    }
  }

  try {
    const resend = new Resend(apiKey)
    const { data, error } = await resend.emails.send({
      from,
      to,
      subject,
      html: `
        <div style="font-family: 'Manrope', Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px; background: #f7f9f7; color: #202923;">
          <div style="background: #ffffff; border: 1px solid #e8ede9; border-radius: 16px; padding: 32px;">
            <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #7d6435; margin: 0 0 8px;">BizOS 360</p>
            <h1 style="font-size: 22px; margin: 0 0 12px;">${heading}</h1>
            <p style="font-size: 14px; line-height: 1.6; color: #737d76; margin: 0 0 24px;">${intro}</p>
            <div style="margin: 0 0 24px; text-align: center;">
              <a href="${actionUrl}" style="display: inline-block; background: #236b50; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
                ${buttonLabel}
              </a>
            </div>
            <div style="background: #eaf4ee; border-radius: 12px; padding: 16px; text-align: center; font-family: monospace; font-size: 26px; font-weight: 700; letter-spacing: 0.35em; color: #236b50;">
              ${otp}
            </div>
            <p style="font-size: 12px; color: #737d76; margin: 20px 0 0; line-height: 1.5;">
              This link and code expire in 15 minutes and can only be used once. If the button doesn't work, copy this URL into your browser:<br />
              <span style="word-break: break-all; color: #236b50;">${actionUrl}</span>
            </p>
          </div>
        </div>
      `,
    })

    if (error) {
      await recordEmailLog({ to, subject, category: 'system', eventType: purpose, status: 'failed', error: error.message })
      return {
        sent: false,
        configured: true,
        devMode: false,
        message: `Resend delivery failed: ${error.message}`,
      }
    }

    await recordEmailLog({ to, subject, category: 'system', eventType: purpose, status: 'sent', providerMessageId: data?.id || '' })
    return {
      sent: true,
      configured: true,
      devMode: false,
      providerMessageId: data?.id || '',
      message:
        purpose === 'verify_email'
          ? `Verification email sent to ${to}. Check your inbox for the verification link or 6-digit code.`
          : `Password reset email sent to ${to}. Check your inbox for the reset link or 6-digit code.`,
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Unexpected Resend transport error.'
    await recordEmailLog({ to, subject, category: 'system', eventType: purpose, status: 'failed', error: reason })
    return {
      sent: false,
      configured: true,
      devMode: false,
      message: `Resend delivery failed: ${reason}`,
    }
  }
}
