import { Resend } from 'resend'
import { ApiError } from './api-response'

export type EmailSendResult = {
  sent: boolean
  message: string
}

const DEFAULT_FROM = 'BizOS 360 <onboarding@resend.dev>'

export function assertEmailConfigured() {
  if (!process.env.RESEND_API_KEY?.trim()) {
    throw new ApiError(
      'Email delivery is not configured. Set RESEND_API_KEY (and RESEND_FROM_EMAIL) in the project environment variables.',
      503,
    )
  }
}

export async function sendOtpEmail({
  to,
  name,
  otp,
  purpose,
}: {
  to: string
  name: string
  otp: string
  purpose: 'verify_email' | 'reset_password'
}): Promise<EmailSendResult> {
  assertEmailConfigured()
  const apiKey = process.env.RESEND_API_KEY!.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM

  const subject =
    purpose === 'verify_email' ? 'Verify your BizOS 360 account' : 'Reset your BizOS 360 password'
  const heading =
    purpose === 'verify_email' ? 'Verify your email address' : 'Password reset verification code'
  const safeName = name.replace(/[<>&"']/g, '')
  const intro =
    purpose === 'verify_email'
      ? `Hi ${safeName}, enter this 6-digit verification code to activate your BizOS 360 workspace:`
      : `Hi ${safeName}, enter this 6-digit code to reset your BizOS 360 password:`

  const resend = new Resend(apiKey)
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    text: `${intro}\n\n${otp}\n\nThis code expires in 15 minutes. If you didn't request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: 'Manrope', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #f7f9f7; color: #202923;">
        <div style="background: #ffffff; border: 1px solid #e8ede9; border-radius: 16px; padding: 32px;">
          <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #7d6435; margin: 0 0 8px;">BizOS 360</p>
          <h1 style="font-size: 22px; margin: 0 0 12px;">${heading}</h1>
          <p style="font-size: 14px; line-height: 1.6; color: #737d76; margin: 0 0 24px;">${intro}</p>
          <div style="background: #eaf4ee; border-radius: 12px; padding: 16px; text-align: center; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.35em; color: #236b50;">
            ${otp}
          </div>
          <p style="font-size: 12px; color: #737d76; margin: 20px 0 0;">This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  })

  if (error) {
    console.error('[BizOS Email] Resend delivery failed:', error.message)
    throw new ApiError(`We couldn't send the email: ${error.message}`, 502)
  }

  return {
    sent: true,
    message: `A 6-digit code was sent to ${to}.`,
  }
}
