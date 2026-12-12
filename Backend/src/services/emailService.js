import nodemailer from "nodemailer";

const createTransport = () => {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : port === 465;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const sendPasswordResetOtpEmail = async ({ to, fullName, otp }) => {
  const fromAddress = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim();
  const safeName = escapeHtml(fullName || "Student");
  const subject = "IT_Path Password Reset OTP";
  const text = [
    `Hi ${fullName || "Student"},`,
    "",
    `Your IT_Path password reset OTP is: ${otp}`,
    "This code expires in 10 minutes.",
    "",
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="color: #424B54; margin-top: 0;">IT_Path Password Reset</h2>
      <p style="color: #374151;">Hi ${safeName},</p>
      <p style="color: #374151;">Use the 6-digit OTP below to reset your password. It expires in <strong>10 minutes</strong>.</p>
      <div style="margin: 24px 0; padding: 16px; background: #faf9f6; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 8px; color: #424B54;">
        ${otp}
      </div>
      <p style="color: #6b7280; font-size: 13px;">If you did not request a password reset, you can ignore this email.</p>
    </div>
  `;

  if (process.env.RESEND_API_KEY?.trim()) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress || "IT_Path <onboarding@resend.dev>",
        to,
        subject,
        text,
        html,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to send OTP email via Resend: ${errorText}`);
    }
    return;
  }

  const transporter = createTransport();
  if (!transporter) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV OTP] Password reset OTP for ${to}: ${otp}`);
      return;
    }
    const configError = new Error(
      "Email service is not configured. Add SMTP_USER and SMTP_PASS (or RESEND_API_KEY) to your backend environment variables."
    );
    configError.status = 503;
    throw configError;
  }

  await transporter.sendMail({
    from: fromAddress ? `"IT_Path" <${fromAddress}>` : undefined,
    to,
    subject,
    text,
    html,
  });
};
