import nodemailer from "nodemailer";

export const sendEmail = async (options) => {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT?.trim() || 465);
  const service = process.env.SMTP_SERVICE?.trim();
  const user = process.env.SMTP_MAIL?.trim();
  const pass = process.env.SMTP_PASSWORD?.trim();

  const missing = [
    !host && !service && "SMTP_HOST/SMTP_SERVICE",
    !user && "SMTP_MAIL",
    !pass && "SMTP_PASSWORD",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(`Email service not configured: missing ${missing.join(", ")}`);
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    service: service || undefined,
    auth: { user, pass },
  });

  const mailOptions = {
    from: user,
    to: options.email,
    subject: options.subject,
    text: options.message,
  };

  await transporter.sendMail(mailOptions);
};
