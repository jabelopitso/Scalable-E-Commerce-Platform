const express = require('express');
const nodemailer = require('nodemailer');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 8086;

app.use(express.json());

// Email transporter setup (using Gmail as example)
const transporter = nodemailer.createTransporter({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER || 'your-email@gmail.com',
    pass: process.env.SMTP_PASS || 'your-app-password'
  }
});

const emailSchema = Joi.object({
  to: Joi.string().email().required(),
  subject: Joi.string().required(),
  text: Joi.string(),
  html: Joi.string(),
  template: Joi.string().valid('order_confirmation', 'shipping_update', 'welcome'),
  data: Joi.object()
});

const smsSchema = Joi.object({
  to: Joi.string().required(),
  message: Joi.string().required()
});

// Email templates
const emailTemplates = {
  order_confirmation: (data) => ({
    subject: `Order Confirmation - Order #${data.orderId}`,
    html: `
      <h2>Thank you for your order!</h2>
      <p>Your order #${data.orderId} has been confirmed.</p>
      <p>Total Amount: $${data.totalAmount}</p>
      <p>We'll send you updates as your order is processed.</p>
    `
  }),
  
  shipping_update: (data) => ({
    subject: `Shipping Update - Order #${data.orderId}`,
    html: `
      <h2>Your order is on the way!</h2>
      <p>Order #${data.orderId} has been shipped.</p>
      <p>Tracking Number: ${data.trackingNumber}</p>
      <p>Expected Delivery: ${data.expectedDelivery}</p>
    `
  }),
  
  welcome: (data) => ({
    subject: 'Welcome to our E-Commerce Platform!',
    html: `
      <h2>Welcome ${data.firstName}!</h2>
      <p>Thank you for joining our platform.</p>
      <p>Start shopping and enjoy great deals!</p>
    `
  })
};

app.post('/email', async (req, res) => {
  try {
    const { error } = emailSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { to, subject, text, html, template, data } = req.body;
    
    let emailContent = { subject, text, html };
    
    // Use template if provided
    if (template && emailTemplates[template]) {
      emailContent = emailTemplates[template](data || {});
    }
    
    const mailOptions = {
      from: process.env.SMTP_USER || 'noreply@ecommerce.com',
      to,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html
    };
    
    // In production, you would actually send the email
    // await transporter.sendMail(mailOptions);
    
    // For demo purposes, just log the email
    console.log('Email sent:', {
      to: mailOptions.to,
      subject: mailOptions.subject,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      message: 'Email sent successfully',
      messageId: `msg_${Date.now()}`
    });
    
  } catch (error) {
    console.error('Email sending error:', error);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

app.post('/sms', async (req, res) => {
  try {
    const { error } = smsSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { to, message } = req.body;
    
    // In production, you would integrate with SMS service like Twilio
    // For demo purposes, just log the SMS
    console.log('SMS sent:', {
      to,
      message,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      message: 'SMS sent successfully',
      messageId: `sms_${Date.now()}`
    });
    
  } catch (error) {
    console.error('SMS sending error:', error);
    res.status(500).json({ error: 'Failed to send SMS' });
  }
});

app.post('/order-notification', async (req, res) => {
  try {
    const { email, orderId, totalAmount, status } = req.body;
    
    let template, data;
    
    switch (status) {
      case 'confirmed':
        template = 'order_confirmation';
        data = { orderId, totalAmount };
        break;
      case 'shipped':
        template = 'shipping_update';
        data = { 
          orderId, 
          trackingNumber: `TRK${Date.now()}`,
          expectedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toDateString()
        };
        break;
      default:
        return res.status(400).json({ error: 'Invalid order status for notification' });
    }
    
    const emailContent = emailTemplates[template](data);
    
    console.log('Order notification sent:', {
      to: email,
      subject: emailContent.subject,
      orderId,
      status,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      message: 'Order notification sent successfully',
      messageId: `order_${orderId}_${Date.now()}`
    });
    
  } catch (error) {
    console.error('Order notification error:', error);
    res.status(500).json({ error: 'Failed to send order notification' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'Notification Service is running' });
});

app.listen(PORT, () => {
  console.log(`Notification Service running on port ${PORT}`);
});