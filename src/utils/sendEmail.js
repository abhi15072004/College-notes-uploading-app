const nodemailer = require('nodemailer');
const config = require('../config/env');

const sendEmail = async (options) => {
  // Create transporter for Gmail
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });

  const message = {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || undefined,
  };

  const info = await transporter.sendMail(message);

  console.log('Message sent: %s', info.messageId);
  return info;
};

module.exports = sendEmail;
