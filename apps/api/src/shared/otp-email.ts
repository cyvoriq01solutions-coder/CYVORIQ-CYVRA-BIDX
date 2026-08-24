import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY?.trim();
const fromAddress =
  process.env.RESEND_FROM_EMAIL?.trim() || "CYVRA BidX <noreply@cyvoriq.in>";

let resendClient: Resend | null = null;

export function isOtpEmailEnabled(): boolean {
  return Boolean(resendApiKey);
}

function getClient(): Resend {
  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }
  if (!resendClient) {
    resendClient = new Resend(resendApiKey);
  }
  return resendClient;
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  const client = getClient();
  const { error } = await client.emails.send({
    from: fromAddress,
    to: [to],
    subject: `${code} is your CYVRA BidX verification code`,
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #0b1f33;">Verify your email</h2>
        <p>Use this one-time code to complete registration on CYVRA BidX:</p>
        <p style="font-size: 28px; font-weight: 700; letter-spacing: 0.2em; color: #0d9488;">${code}</p>
        <p style="color: #64748b; font-size: 14px;">This code expires in 15 minutes. If you did not register, you can ignore this email.</p>
        <p style="color: #64748b; font-size: 14px;">— CYVORIQ Solutions</p>
      </div>
    `,
    text: `Your CYVRA BidX verification code is ${code}. It expires in 15 minutes.`,
  });

  if (error) {
    console.error("Resend OTP email failed:", error.message);
    throw new Error(error.message);
  }
}
