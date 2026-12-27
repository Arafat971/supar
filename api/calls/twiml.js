'use strict';

// Twilio calls this public HTTPS endpoint. It deliberately returns static TwiML:
// no phone number, user name or other request data is reflected into XML.
module.exports = async (req, res) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    res.statusCode = 405;
    return res.end('Method not allowed');
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end('<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en">CHAT Pay call connected. This is a provider test message.</Say><Pause length="1"/><Hangup/></Response>');
};
