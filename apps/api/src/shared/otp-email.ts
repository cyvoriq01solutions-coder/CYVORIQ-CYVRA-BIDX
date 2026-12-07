import { Resend } from "resend";

const DEFAULT_FROM = "CYVRA BidX <noreply@otp.cyvoriq.in>";

function getResendApiKey(): string | undefined {
  return process.env.RESEND_API_KEY?.trim() || undefined;
}

function getFromAddress(): string {
  return (
    process.env.RESEND_FROM?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    DEFAULT_FROM
  );
}

export function isOtpEmailEnabled(): boolean {
  return Boolean(getResendApiKey());
}

async function sendTemplatedCode(opts: {
  to: string;
  code: string;
  subject: string;
  heading: string;
  intro: string;
  category: "otp" | "password-reset";
}): Promise<void> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }
  const client = new Resend(apiKey);
  const { error } = await client.emails.send({
    from: getFromAddress(),
    to: [opts.to],
    subject: opts.subject,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #0b1f33;">${opts.heading}</h2>
        <p>${opts.intro}</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 0.2em; color: #0d9488;">${opts.code}</p>
        <p style="color: #64748b; font-size: 14px;">If you did not request this, you can safely ignore this email.</p>
        <p style="color: #64748b; font-size: 14px;">— CYVORIQ Solutions</p>
      </div>
    `,
    text: `${opts.intro} Code: ${opts.code}`,
    tags: [{ name: "category", value: opts.category }],
  });

  if (error) {
    console.error("Resend email failed:", error.message);
    throw new Error(error.message);
  }
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  await sendTemplatedCode({
    to,
    code,
    subject: `${code} is your CYVRA BidX verification code`,
    heading: "Verify your email",
    intro: "Use this one-time code to verify your CYVRA BidX account:",
    category: "otp",
  });
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<void> {
  await sendTemplatedCode({
    to,
    code,
    subject: "Reset your CYVRA BidX password",
    heading: "Reset your password",
    intro: "Use this one-time code to reset your CYVRA BidX password:",
    category: "password-reset",
  });
}
