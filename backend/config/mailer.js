const nodemailer = require('nodemailer');

/**
 * Escapes special HTML characters before interpolating dynamic strings into HTML email templates.
 * @param {string} value
 * @returns {string}
 */
const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Creates a reusable Nodemailer SMTP transporter using environment configuration.
 * Returns null if SMTP credentials are not yet configured.
 */
const createTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
};

/**
 * Formats a Date object into a readable date string for email summaries.
 * @param {Date|string} dateValue
 * @returns {string}
 */
const formatDate = (dateValue) => {
  return new Date(dateValue).toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

/**
 * Sends a rental confirmation email containing order ID, dates, itemized books,
 * formats, quantities, and total rental fee.
 * @param {Object} params
 * @param {Object} params.user - Authenticated user ({ name, email })
 * @param {Object} params.order - Saved RentalOrder document
 */
const sendRentalConfirmationEmail = async ({ user, order }) => {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(
      'Nodemailer skipped: SMTP_HOST, SMTP_USER, or SMTP_PASS is missing in .env'
    );
    return { sent: false, reason: 'SMTP not configured' };
  }

  const rowsHtml = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${escapeHtml(item.title)}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${escapeHtml(item.format)}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: center;">${Number(item.quantity)}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">LKR ${(Number(item.feePerBook) * Number(item.quantity)).toFixed(2)}</td>
        </tr>
      `
    )
    .join('');

  const itemsText = order.items
    .map(
      (item) =>
        `- ${item.title} (${item.format}) x ${item.quantity} = LKR ${(Number(item.feePerBook) * Number(item.quantity)).toFixed(2)}`
    )
    .join('\n');

  const rentalDateStr = formatDate(order.orderDate);
  const dueDateStr = formatDate(order.dueDate);
  const safeName = escapeHtml(user.name);
  const safeOrderCode = escapeHtml(order.orderCode);

  const mailOptions = {
    from: process.env.FROM_EMAIL || process.env.SMTP_USER,
    to: user.email,
    subject: `Rental Confirmation - Order ${order.orderCode}`,
    text: [
      `Hello ${user.name},`,
      '',
      'Your book rental order has been confirmed.',
      `Order ID: ${order.orderCode}`,
      `Rental Date: ${rentalDateStr}`,
      `Due Date: ${dueDateStr}`,
      '',
      'Rented Books:',
      itemsText,
      '',
      `Total Rental Fee: LKR ${Number(order.totalRentalFee).toFixed(2)}`,
      '',
      'Thank you for using our Library & Book Rental System.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1f2937;">
        <h2>Book Rental Confirmation</h2>
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Your rental order has been confirmed. Here is your summary:</p>
        <ul>
          <li><strong>Order ID:</strong> ${safeOrderCode}</li>
          <li><strong>Rental Date:</strong> ${rentalDateStr}</li>
          <li><strong>Due Date:</strong> ${dueDateStr}</li>
        </ul>
        <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
          <thead>
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: left;">Book Title</th>
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: left;">Format</th>
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: center;">Qty</th>
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <p style="font-size: 16px; margin-top: 16px;">
          <strong>Total Rental Fee: LKR ${Number(order.totalRentalFee).toFixed(2)}</strong>
        </p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
  return { sent: true };
};

module.exports = { sendRentalConfirmationEmail };