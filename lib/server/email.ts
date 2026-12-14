import { Resend } from 'resend'

type EmailSendResult = {
  sent: boolean
  devMode: boolean
  devOtp?: string
  message: string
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
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'BizOS 360 <onboarding@resend.dev>'

  const subject =
    purpose === 'verify_email' ? 'Verify your BizOS 360 account' : 'Reset your BizOS 360 password'
  const heading =
    purpose === 'verify_email' ? 'Verify your email address' : 'Password reset verification code'
  const intro =
    purpose === 'verify_email'
      ? `Hi ${name}, enter this 6-digit verification code to activate your BizOS 360 workspace:`
      : `Hi ${name}, enter this 6-digit code to reset your BizOS 360 password:`

  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not configured in production.')
    }
    console.info(`[BizOS Dev Email Fallback] ${purpose} OTP for ${to}: ${otp}`)
    return {
      sent: false,
      devMode: true,
      devOtp: otp,
      message: 'RESEND_API_KEY is not configured. Using development OTP delivery.',
    }
  }

  const resend = new Resend(apiKey)
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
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
    throw new Error(`Resend delivery error: ${error.message}`)
  }

  return {
    sent: true,
    devMode: false,
    message: `Verification code sent to ${to}.`,
  }
}
