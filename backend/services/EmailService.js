const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

function isSmtpConfigured() {
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';
  return Boolean(process.env.SMTP_HOST && user && pass && !user.startsWith('YOUR_') && !pass.startsWith('YOUR_'));
}

let transporter = null;
function getTransporter() {
  if (!transporter && isSmtpConfigured()) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

function wrapTemplate(title, bodyHtml) {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;">
      <div style="background:#168A50;padding:20px 24px;color:#fff;">
        <h1 style="margin:0;font-size:20px;">Quick<span style="color:#FFC83D;">Basket</span></h1>
      </div>
      <div style="padding:24px;color:#111827;line-height:1.6;">
        <h2 style="margin-top:0;font-size:18px;">${title}</h2>
        ${bodyHtml}
      </div>
      <div style="background:#f9fafb;padding:14px 24px;font-size:12px;color:#6b7280;">
        QuickBasket Hyperlocal Grocery Marketplace
      </div>
    </div>
  `;
}

async function sendMailSafe({ to, subject, title, html }) {
  try {
    const tx = getTransporter();
    if (!tx) {
      logger.info(`[Email-Log] To=${to} | Subject="${subject}"`);
      return false;
    }
    await tx.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@quickbasket.in',
      to,
      subject,
      html: wrapTemplate(title, html),
    });
    logger.info(`[Email-Sent] To=${to} | Subject="${subject}"`);
    return true;
  } catch (error) {
    logger.error(`[Email-Error] To=${to} | Subject="${subject}" | ${error.message}`);
    return false;
  }
}

class EmailService {
  static async sendPasswordResetEmail(email, resetToken) {
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;
    return sendMailSafe({
      to: email,
      subject: 'Reset your QuickBasket password',
      title: 'Password Reset Request',
      html: `<p>Click the link below to reset your password (valid for 15 minutes):</p>
             <p><a href="${resetUrl}" style="color:#168A50;font-weight:600;">Reset Password</a></p>`,
    });
  }

  static async sendWelcomeEmail(email, fullName) {
    return sendMailSafe({
      to: email,
      subject: 'Welcome to QuickBasket!',
      title: `Welcome, ${fullName || 'Customer'}!`,
      html: `<p>Your QuickBasket account is ready. Browse nearby neighbourhood stores and get fresh groceries delivered fast.</p>`,
    });
  }

  static async sendOrderConfirmation(email, orderNumber, grandTotal) {
    return sendMailSafe({
      to: email,
      subject: `QuickBasket Order #${orderNumber} Confirmed`,
      title: `Order #${orderNumber} Received`,
      html: `<p>Thank you for your order! Total amount: <strong>₹${Number(grandTotal || 0).toFixed(2)}</strong>.</p>`,
    });
  }

  static async sendOrderStatusUpdate(email, orderNumber, status) {
    return sendMailSafe({
      to: email,
      subject: `Order #${orderNumber} is now ${status.replace(/_/g, ' ')}`,
      title: 'Order Status Update',
      html: `<p>Your order <strong>#${orderNumber}</strong> status has been updated to <strong>${status.replace(/_/g, ' ')}</strong>.</p>`,
    });
  }

  static async sendPaymentNotification(email, orderNumber, status, amount) {
    return sendMailSafe({
      to: email,
      subject: `Payment ${status} for Order #${orderNumber}`,
      title: `Payment ${status}`,
      html: `<p>Payment of <strong>₹${Number(amount || 0).toFixed(2)}</strong> for order <strong>#${orderNumber}</strong> is <strong>${status}</strong>.</p>`,
    });
  }

  static async sendRefundNotification(email, orderNumber, amount) {
    return sendMailSafe({
      to: email,
      subject: `Refund initiated for Order #${orderNumber}`,
      title: 'Refund Initiated',
      html: `<p>A refund of <strong>₹${Number(amount || 0).toFixed(2)}</strong> for order <strong>#${orderNumber}</strong> has been initiated.</p>`,
    });
  }
}

module.exports = EmailService;
