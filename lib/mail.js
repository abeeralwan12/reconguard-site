'use strict';
// Optional transactional email through Resend's REST API. Never throws, never logs bodies or keys.
// Needs RESEND_API_KEY and MAIL_FROM (an address on a domain verified in Resend). Without them it returns false and the caller carries on.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mailConfigured() { return !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM); }

async function sendMail({ to, subject, text, html }) {
  if (!mailConfigured()) return false;
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html })
    });
    return r.ok;
  } catch (e) { return false; } finally { clearTimeout(timer); }
}

function affiliateWelcome({ lang, name, code, key, base }) {
  const ar = lang !== 'en';
  const share = `${base}/?ref=${code}`, dash = `${base}/dashboard#code=${code}&key=${key}`;
  if (ar) {
    const subject = 'بيانات دخول لوحة المسوّق | ReconGuard';
    const text = `مرحباً ${name}،\n\nتم إنشاء حسابك في برنامج المسوّقين.\n\nالكود: ${code}\nالمفتاح السري: ${key}\n\nرابط المشاركة:\n${share}\n\nرابط لوحتك السرّي (يفتح اللوحة مباشرة):\n${dash}\n\nاحتفظ بهذه الرسالة. المفتاح لا يمكن استرجاعه، ولا تشاركه مع أحد.\n`;
    const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;color:#111"><p>مرحباً ${esc(name)}،</p><p>تم إنشاء حسابك في برنامج المسوّقين.</p><p><b>الكود:</b> <code style="font-size:16px">${esc(code)}</code><br><b>المفتاح السري:</b> <code style="font-size:16px">${esc(key)}</code></p><p>رابط المشاركة:<br><a href="${esc(share)}">${esc(share)}</a></p><p>رابط لوحتك السرّي:<br><a href="${esc(dash)}">${esc(dash)}</a></p><p style="color:#a00"><b>احتفظ بهذه الرسالة.</b> المفتاح لا يمكن استرجاعه، ولا تشاركه مع أحد.</p></div>`;
    return { subject, text, html };
  }
  const subject = 'Your affiliate dashboard details | ReconGuard';
  const text = `Hello ${name},\n\nYour affiliate account is ready.\n\nCode: ${code}\nSecret key: ${key}\n\nShare link:\n${share}\n\nYour private dashboard link (opens the dashboard directly):\n${dash}\n\nKeep this email. The key cannot be recovered. Do not share it with anyone.\n`;
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.7;color:#111"><p>Hello ${esc(name)},</p><p>Your affiliate account is ready.</p><p><b>Code:</b> <code style="font-size:16px">${esc(code)}</code><br><b>Secret key:</b> <code style="font-size:16px">${esc(key)}</code></p><p>Share link:<br><a href="${esc(share)}">${esc(share)}</a></p><p>Your private dashboard link:<br><a href="${esc(dash)}">${esc(dash)}</a></p><p style="color:#a00"><b>Keep this email.</b> The key cannot be recovered. Do not share it with anyone.</p></div>`;
  return { subject, text, html };
}
module.exports = { sendMail, affiliateWelcome, mailConfigured, esc };
