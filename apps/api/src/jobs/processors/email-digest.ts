import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { notifications } from '../../db/schema/notifications.js';
import { users } from '../../db/schema/users.js';
import { defaultEmailService, type EmailService } from '../../modules/email/email.service.js';

export interface DigestUserSummary {
  userId: string;
  email: string;
  unreadCount: number;
  titles: string[];
}

export interface EmailDigestDeps {
  loadUnreadSummaries: () => Promise<DigestUserSummary[]>;
  emailService: EmailService;
}

async function defaultLoadUnreadSummaries(): Promise<DigestUserSummary[]> {
  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      title: notifications.title,
    })
    .from(notifications)
    .innerJoin(users, eq(notifications.userId, users.id))
    .where(and(eq(notifications.isRead, false)));

  const grouped = new Map<string, DigestUserSummary>();
  for (const row of rows) {
    const existing = grouped.get(row.userId) ?? {
      userId: row.userId,
      email: row.email,
      unreadCount: 0,
      titles: [],
    };
    existing.unreadCount += 1;
    if (existing.titles.length < 10) {
      existing.titles.push(row.title);
    }
    grouped.set(row.userId, existing);
  }
  return [...grouped.values()];
}

export async function runEmailDigestJob(
  deps: EmailDigestDeps = {
    loadUnreadSummaries: defaultLoadUnreadSummaries,
    emailService: defaultEmailService,
  },
): Promise<{ sentCount: number }> {
  const summaries = await deps.loadUnreadSummaries();
  let sentCount = 0;

  for (const summary of summaries) {
    if (summary.unreadCount === 0) continue;
    const bulletText = summary.titles.map((t) => `- ${t}`).join('\n');
    const bulletHtml = summary.titles.map((t) => `<li>${t}</li>`).join('');
    await deps.emailService.send({
      to: summary.email,
      subject: `CloudVault Digest: ${summary.unreadCount} unread updates`,
      text: `You have ${summary.unreadCount} unread notifications:\n${bulletText}`,
      html: `<p>You have <strong>${summary.unreadCount}</strong> unread notifications:</p><ul>${bulletHtml}</ul>`,
    });
    sentCount += 1;
  }

  return { sentCount };
}
