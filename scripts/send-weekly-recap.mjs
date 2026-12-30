import admin from 'firebase-admin';
import nodemailer from 'nodemailer';

const TIMEZONE = 'Australia/Melbourne';
const HOUSEHOLD_ID = process.env.HOUSEHOLD_ID || 'our-2027';
const APP_URL = process.env.APP_URL || 'https://thomaspavitte-beep.github.io/our-2027-todo/';
const DEFAULT_RECIPIENTS = ['thomaspavitte@gmail.com', 'jasphoebe@gmail.com'];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toMelbourneIsoDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

function formatShortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12));
  return new Intl.DateTimeFormat('en-AU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

function personPillHtml(assignee, meName, partnerName) {
  if (assignee === 'me') {
    return `<span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;">${escapeHtml(meName)}</span>`;
  }
  if (assignee === 'partner') {
    return `<span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;background:#FDF2F8;color:#A51B55;border:1px solid #FBCFE8;">${escapeHtml(partnerName)}</span>`;
  }
  if (assignee === 'both') {
    return `<span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;background:#FFFBEB;color:#A15104;border:1px solid #FDE68A;">Shared</span>`;
  }
  return `<span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;background:#F5F2EC;color:#665F57;border:1px solid #E5DFD5;">Open</span>`;
}

async function main() {
  const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!saRaw) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT secret.');
  }

  const gmailUser = process.env.GMAIL_USER || 'thomaspavitte@gmail.com';
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (!gmailPass) {
    throw new Error('Missing GMAIL_APP_PASSWORD secret.');
  }

  const serviceAccount = JSON.parse(saRaw);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  const db = admin.firestore();
  const tasksSnap = await db.collection(`households/${HOUSEHOLD_ID}/tasks`).get();
  const settingsSnap = await db.doc(`households/${HOUSEHOLD_ID}/meta/settings`).get();

  const tasks = tasksSnap.docs.map((d) => d.data());
  const settings = settingsSnap.exists ? settingsSnap.data() : {};

  const appTitle = settings?.appTitle || 'Our 2027';
  const meName = settings?.profiles?.me?.name || 'Thomas';
  const partnerName = settings?.profiles?.partner?.name || 'Jasmine';
  const categories = Array.isArray(settings?.categories) ? settings.categories : [];
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const now = new Date();
  const todayIso = toMelbourneIsoDate(now);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAheadIso = toMelbourneIsoDate(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000));

  const doneThisWeek = tasks
    .filter((t) => t.completed && t.completedAt && new Date(t.completedAt) >= sevenDaysAgo)
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const active = tasks.filter((t) => !t.completed);
  const overdue = active
    .filter((t) => t.dueDate && t.dueDate < todayIso)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const dueNextWeek = active
    .filter((t) => t.dueDate && t.dueDate >= todayIso && t.dueDate <= sevenDaysAheadIso)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const addedThisWeek = active
    .filter((t) => t.createdAt && new Date(t.createdAt) >= sevenDaysAgo)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const upcoming = [...overdue, ...dueNextWeek];
  const totalDone2027 = tasks.filter((t) => t.completed).length;

  const openMe = active.filter((t) => t.assignee === 'me').length;
  const openPartner = active.filter((t) => t.assignee === 'partner').length;
  const openBoth = active.filter((t) => t.assignee === 'both').length;

  const dateHeader = new Intl.DateTimeFormat('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: TIMEZONE,
  }).format(now);

  const renderTaskRow = (t, showDoneStyle = false) => {
    const cat = catMap.get(t.categoryId);
    const catText = cat ? `${cat.emoji || ''} ${cat.name}` : '';
    const dueLabel = t.dueDate
      ? t.dueDate < todayIso
        ? `<span style="color:#C62828;font-weight:600;">Overdue · ${formatShortDate(t.dueDate)}</span>`
        : `<span style="color:#7D766C;">${formatShortDate(t.dueDate)}</span>`
      : '';
    const meta = [dueLabel, escapeHtml(catText)].filter(Boolean).join(' &middot; ');
    const whoPill = showDoneStyle
      ? `<span style="font-size:11px;color:#7D766C;font-weight:600;">${escapeHtml(
          t.completedBy === 'partner' ? partnerName : meName
        )}</span>`
      : personPillHtml(t.assignee, meName, partnerName);

    return `
      <tr>
        <td style="padding:11px 14px;border-bottom:1px solid #F1ECE3;">
          <div style="font-size:14px;font-weight:600;color:${showDoneStyle ? '#7D766C' : '#1E1C1A'};${
      showDoneStyle ? 'text-decoration:line-through;' : ''
    }">${escapeHtml(t.title)}</div>
          ${meta ? `<div style="font-size:12px;margin-top:2px;color:#8E877D;">${meta}</div>` : ''}
        </td>
        <td style="padding:11px 14px;border-bottom:1px solid #F1ECE3;text-align:right;white-space:nowrap;vertical-align:middle;">
          ${whoPill}
        </td>
      </tr>
    `;
  };

  const html = `
  <!doctype html>
  <html>
    <body style="margin:0;padding:24px 12px;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1E1C1A;">
      <div style="max-width:560px;margin:0 auto;">
        <div style="margin-bottom:18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#D9532F;">Weekly Recap &middot; ${escapeHtml(dateHeader)}</div>
          <h1 style="margin:6px 0 4px;font-family:Georgia,serif;font-size:32px;font-weight:400;color:#1E1C1A;">${escapeHtml(appTitle)}</h1>
          <p style="margin:0;font-size:14px;color:#7D766C;">Here’s what you and ${escapeHtml(partnerName)} ticked off this week and what’s coming up.</p>
        </div>

        <!-- Pulse tiles -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px;border-collapse:separate;border-spacing:8px 0;">
          <tr>
            <td width="33%" style="background:#EDF8F1;border:1px solid #C4E5D2;border-radius:14px;padding:14px 8px;text-align:center;">
              <div style="font-size:24px;font-weight:700;color:#1B683C;">${doneThisWeek.length}</div>
              <div style="font-size:11px;font-weight:600;color:#2A7249;margin-top:2px;">Done this week</div>
            </td>
            <td width="33%" style="background:#FDF0EB;border:1px solid #F2CFC4;border-radius:14px;padding:14px 8px;text-align:center;">
              <div style="font-size:24px;font-weight:700;color:#A9391A;">${upcoming.length}</div>
              <div style="font-size:11px;font-weight:600;color:#B44626;margin-top:2px;">Due next 7 days</div>
            </td>
            <td width="33%" style="background:#EEF4FC;border:1px solid #C8DAEE;border-radius:14px;padding:14px 8px;text-align:center;">
              <div style="font-size:24px;font-weight:700;color:#234880;">${active.length}</div>
              <div style="font-size:11px;font-weight:600;color:#2E5796;margin-top:2px;">Total open</div>
            </td>
          </tr>
        </table>

        <!-- Done this week -->
        <div style="background:#FFFFFF;border:1px solid #C4E5D2;border-radius:16px;overflow:hidden;margin-bottom:16px;">
          <div style="background:#EDF8F1;padding:10px 14px;font-size:12px;font-weight:700;color:#1B683C;letter-spacing:0.03em;text-transform:uppercase;">
            &#10003; Done This Week (${doneThisWeek.length})
          </div>
          ${
            doneThisWeek.length === 0
              ? `<div style="padding:14px;font-size:13px;color:#8E877D;">No tasks ticked off in the last 7 days yet.</div>`
              : `<table width="100%" cellpadding="0" cellspacing="0">${doneThisWeek
                  .map((t) => renderTaskRow(t, true))
                  .join('')}</table>`
          }
        </div>

        <!-- Coming up -->
        <div style="background:#FFFFFF;border:1px solid #F2CFC4;border-radius:16px;overflow:hidden;margin-bottom:16px;">
          <div style="background:#FDF0EB;padding:10px 14px;font-size:12px;font-weight:700;color:#A9391A;letter-spacing:0.03em;text-transform:uppercase;">
            Coming Up Next 7 Days (${upcoming.length})
          </div>
          ${
            upcoming.length === 0
              ? `<div style="padding:14px;font-size:13px;color:#8E877D;">No deadlines due in the next 7 days.</div>`
              : `<table width="100%" cellpadding="0" cellspacing="0">${upcoming
                  .map((t) => renderTaskRow(t, false))
                  .join('')}</table>`
          }
        </div>

        ${
          addedThisWeek.length > 0
            ? `
        <div style="background:#FFFFFF;border:1px solid #E1CCF0;border-radius:16px;overflow:hidden;margin-bottom:18px;">
          <div style="background:#F7F0FC;padding:10px 14px;font-size:12px;font-weight:700;color:#692C8F;letter-spacing:0.03em;text-transform:uppercase;">
            Fresh Ideas Added This Week (${addedThisWeek.length})
          </div>
          <table width="100%" cellpadding="0" cellspacing="0">
            ${addedThisWeek.slice(0, 6).map((t) => renderTaskRow(t, false)).join('')}
          </table>
        </div>`
            : ''
        }

        <div style="text-align:center;margin:20px 0;">
          <a href="${APP_URL}" style="display:inline-block;background:#1E1C1A;color:#FAF8F4;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:999px;">
            Open ${escapeHtml(appTitle)} &rarr;
          </a>
        </div>

        <p style="text-align:center;font-size:12px;color:#8E877D;margin:0;">
          Open breakdown: ${escapeHtml(meName)} (${openMe}) &middot; ${escapeHtml(partnerName)} (${openPartner}) &middot; Shared (${openBoth})<br/>
          ${totalDone2027} tasks completed together in 2027
        </p>
      </div>
    </body>
  </html>
  `;

  const textLines = [
    `${appTitle} — Weekly Recap (${dateHeader})`,
    '',
    `Done this week (${doneThisWeek.length}):`,
    ...(doneThisWeek.length
      ? doneThisWeek.map(
          (t) => `- ${t.title} (${t.completedBy === 'partner' ? partnerName : meName})`
        )
      : ['- None yet']),
    '',
    `Coming up next 7 days (${upcoming.length}):`,
    ...(upcoming.length
      ? upcoming.map((t) => `- ${t.title} (${formatShortDate(t.dueDate)})`)
      : ['- No deadlines']),
    '',
    `Open: ${active.length} (${meName}: ${openMe}, ${partnerName}: ${openPartner}, Shared: ${openBoth})`,
    `Open the app: ${APP_URL}`,
  ];

  const recipients = (process.env.RECIPIENT_EMAILS || DEFAULT_RECIPIENTS.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  });

  const subject = `${appTitle} Weekly Recap — ${doneThisWeek.length} done, ${upcoming.length} coming up`;

  await transporter.sendMail({
    from: `"${appTitle}" <${gmailUser}>`,
    to: recipients.join(', '),
    subject,
    text: textLines.join('\n'),
    html,
  });

  console.log(`Sent weekly recap email to ${recipients.join(', ')}`);

  // Optional: also send a short summary ping if ntfy is enabled in Firestore settings
  if (settings?.ntfy?.enabled && settings?.ntfy?.topic) {
    const base = (settings.ntfy.serverUrl || 'https://ntfy.sh').replace(/\/+$/, '');
    const params = new URLSearchParams({
      title: `${appTitle} Weekly Recap`,
      tags: 'calendar,sparkles',
      click: APP_URL,
    });
    await fetch(`${base}/${encodeURIComponent(settings.ntfy.topic)}?${params.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: `${doneThisWeek.length} done this week · ${upcoming.length} coming up next 7 days. Check your inbox for the full recap!`,
    });
    console.log('Also sent ntfy phone notification.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
