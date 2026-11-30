import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction, closePool } from '../src/config/db.js';
import { hashPassword } from '../src/utils/security.js';

const __filename = fileURLToPath(import.meta.url);

const SEED_USERS = [
  {
    name: 'Amina Hadžić',
    email: 'amina.citizen@civicpulse.ba',
    password: 'Citizen123!',
    role: 'citizen',
  },
  {
    name: 'Emir Kovačević',
    email: 'emir.citizen@civicpulse.ba',
    password: 'Citizen123!',
    role: 'citizen',
  },
  {
    name: 'Selma Begović',
    email: 'moderator@civicpulse.ba',
    password: 'Moderator123!',
    role: 'moderator',
  },
];

const SEED_ISSUES = [
  {
    title: 'Deep pothole near Skenderija tram crossing',
    description:
      'Large asphalt depression right at the crosswalk beside Skenderija bridge causing cars to swerve into the bike lane during peak traffic.',
    category: 'roads',
    status: 'in_progress',
    severity: 'high',
    neighborhood: 'Skenderija',
    latitude: 43.8548,
    longitude: 18.4149,
    reporterEmail: 'amina.citizen@civicpulse.ba',
    daysAgo: 6,
    upvoterEmails: ['amina.citizen@civicpulse.ba', 'emir.citizen@civicpulse.ba', 'moderator@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 6, by: 'amina.citizen@civicpulse.ba' },
      { status: 'acknowledged', note: 'Verified by municipal road inspection', daysAgo: 5, by: 'moderator@civicpulse.ba' },
      { status: 'in_progress', note: 'Asphalt crew scheduled for evening repair', daysAgo: 2, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Three streetlights out along Vilsonovo šetalište',
    description:
      'Section between Ars Aevi bridge and Elektroprivreda has been completely dark since Tuesday evening, reducing visibility for pedestrians and cyclists.',
    category: 'lighting',
    status: 'open',
    severity: 'high',
    neighborhood: 'Grbavica',
    latitude: 43.8531,
    longitude: 18.3992,
    reporterEmail: 'emir.citizen@civicpulse.ba',
    daysAgo: 3,
    upvoterEmails: ['amina.citizen@civicpulse.ba', 'emir.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 3, by: 'emir.citizen@civicpulse.ba' },
    ],
  },
  {
    title: 'Overflowing recycling bins behind BBI Centar',
    description:
      'Paper and plastic containers have not been emptied in five days and wind is blowing packaging onto the sidewalk.',
    category: 'waste',
    status: 'resolved',
    severity: 'medium',
    neighborhood: 'Centar',
    latitude: 43.8588,
    longitude: 18.4167,
    reporterEmail: 'amina.citizen@civicpulse.ba',
    daysAgo: 10,
    resolvedDaysAgo: 7,
    upvoterEmails: ['amina.citizen@civicpulse.ba', 'emir.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 10, by: 'amina.citizen@civicpulse.ba' },
      { status: 'acknowledged', note: 'Assigned to KJKP Rad collection route', daysAgo: 9, by: 'moderator@civicpulse.ba' },
      { status: 'in_progress', note: 'Extra collection truck dispatched', daysAgo: 8, by: 'moderator@civicpulse.ba' },
      { status: 'resolved', note: 'Containers emptied and surrounding area cleaned', daysAgo: 7, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Broken tram shelter display at Marijin Dvor',
    description:
      'The real-time arrival screen is frozen and the side glass panel has a visible crack after weekend wind gusts.',
    category: 'transit',
    status: 'acknowledged',
    severity: 'medium',
    neighborhood: 'Marijin Dvor',
    latitude: 43.8559,
    longitude: 18.4071,
    reporterEmail: 'emir.citizen@civicpulse.ba',
    daysAgo: 4,
    upvoterEmails: ['amina.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 4, by: 'emir.citizen@civicpulse.ba' },
      { status: 'acknowledged', note: 'Logged with public transit maintenance team', daysAgo: 3, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Leaking water valve near Sebilj Fountain',
    description:
      'Continuous clean water seepage pooling across cobblestones on the east approach to Baščaršija square.',
    category: 'water',
    status: 'open',
    severity: 'critical',
    neighborhood: 'Stari Grad',
    latitude: 43.8598,
    longitude: 18.4312,
    reporterEmail: 'amina.citizen@civicpulse.ba',
    daysAgo: 1,
    upvoterEmails: ['amina.citizen@civicpulse.ba', 'emir.citizen@civicpulse.ba', 'moderator@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 1, by: 'amina.citizen@civicpulse.ba' },
    ],
  },
  {
    title: 'Damaged swing set in Veliki Park playground',
    description:
      'One chain bracket on the toddler swing is rusted through and detached; needs safety inspection before weekend.',
    category: 'parks',
    status: 'resolved',
    severity: 'high',
    neighborhood: 'Centar',
    latitude: 43.8599,
    longitude: 18.4188,
    reporterEmail: 'emir.citizen@civicpulse.ba',
    daysAgo: 12,
    resolvedDaysAgo: 9,
    upvoterEmails: ['amina.citizen@civicpulse.ba', 'emir.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 12, by: 'emir.citizen@civicpulse.ba' },
      { status: 'in_progress', note: 'Swing cordoned off; replacement hardware ordered', daysAgo: 11, by: 'moderator@civicpulse.ba' },
      { status: 'resolved', note: 'New stainless bracket installed and tested', daysAgo: 9, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Missing tactile paving at Dolac Malta intersection',
    description:
      'After recent sidewalk resurfacing, tactile warning tiles for visually impaired pedestrians were not reinstalled at the south curb.',
    category: 'roads',
    status: 'acknowledged',
    severity: 'medium',
    neighborhood: 'Novo Sarajevo',
    latitude: 43.8518,
    longitude: 18.3775,
    reporterEmail: 'amina.citizen@civicpulse.ba',
    daysAgo: 5,
    upvoterEmails: ['emir.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 5, by: 'amina.citizen@civicpulse.ba' },
      { status: 'acknowledged', note: 'Forwarded to contractor under warranty clause', daysAgo: 4, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Clogged storm drain flooding bus bay in Dobrinja',
    description:
      'Standing rainwater covers the curb lane whenever it rains, forcing commuters to step into puddles to board trolleybuses.',
    category: 'water',
    status: 'in_progress',
    severity: 'medium',
    neighborhood: 'Novi Grad',
    latitude: 43.8266,
    longitude: 18.3484,
    reporterEmail: 'emir.citizen@civicpulse.ba',
    daysAgo: 7,
    upvoterEmails: ['amina.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 7, by: 'emir.citizen@civicpulse.ba' },
      { status: 'acknowledged', note: 'Inspection confirmed sediment blockage', daysAgo: 6, by: 'moderator@civicpulse.ba' },
      { status: 'in_progress', note: 'Hydro-jetting crew assigned', daysAgo: 2, by: 'moderator@civicpulse.ba' },
    ],
  },
  {
    title: 'Fallen tree branch blocking Velika Aleja bike path',
    description:
      'Medium oak branch resting across the right half of the paved lane about 300m past the Ilidža park entrance.',
    category: 'parks',
    status: 'resolved',
    severity: 'low',
    neighborhood: 'Ilidža',
    latitude: 43.8295,
    longitude: 18.3016,
    reporterEmail: 'amina.citizen@civicpulse.ba',
    daysAgo: 8,
    resolvedDaysAgo: 7,
    upvoterEmails: ['amina.citizen@civicpulse.ba'],
    history: [
      { status: 'open', note: 'Issue reported by citizen', daysAgo: 8, by: 'amina.citizen@civicpulse.ba' },
      { status: 'resolved', note: 'Parks maintenance cleared branch and swept path', daysAgo: 7, by: 'moderator@civicpulse.ba' },
    ],
  },
];

function timestampDaysAgo(daysAgo) {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

/**
 * Idempotently seeds demo users and Sarajevo civic issues.
 * Safe to invoke multiple times without creating duplicates.
 * @param {import('pg').Pool} [poolOverride]
 */
export async function seedDatabase(poolOverride = pool) {
  return withTransaction(async (client) => {
    const userIdsByEmail = new Map();

    for (const user of SEED_USERS) {
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [user.email]);
      if (existing.rows.length > 0) {
        userIdsByEmail.set(user.email, existing.rows[0].id);
      } else {
        const passwordHash = await hashPassword(user.password);
        const inserted = await client.query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4)
           RETURNING id`,
          [user.name, user.email, passwordHash, user.role]
        );
        userIdsByEmail.set(user.email, inserted.rows[0].id);
      }
    }

    let createdIssues = 0;

    for (const issue of SEED_ISSUES) {
      const existingIssue = await client.query(
        'SELECT id FROM issues WHERE title = $1 AND neighborhood = $2',
        [issue.title, issue.neighborhood]
      );

      if (existingIssue.rows.length > 0) {
        continue;
      }

      const createdAt = timestampDaysAgo(issue.daysAgo);
      const resolvedAt = issue.resolvedDaysAgo !== undefined ? timestampDaysAgo(issue.resolvedDaysAgo) : null;
      const updatedAt = resolvedAt || timestampDaysAgo(issue.history[issue.history.length - 1].daysAgo);
      const reporterId = userIdsByEmail.get(issue.reporterEmail);

      const inserted = await client.query(
        `INSERT INTO issues (
           title, description, category, status, severity,
           neighborhood, latitude, longitude, reporter_id,
           resolved_at, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id`,
        [
          issue.title,
          issue.description,
          issue.category,
          issue.status,
          issue.severity,
          issue.neighborhood,
          issue.latitude,
          issue.longitude,
          reporterId,
          resolvedAt,
          createdAt,
          updatedAt,
        ]
      );

      const issueId = inserted.rows[0].id;
      createdIssues += 1;

      for (const email of issue.upvoterEmails) {
        const upvoterId = userIdsByEmail.get(email);
        if (upvoterId) {
          await client.query(
            `INSERT INTO issue_upvotes (issue_id, user_id)
             VALUES ($1, $2)
             ON CONFLICT (issue_id, user_id) DO NOTHING`,
            [issueId, upvoterId]
          );
        }
      }

      let previousStatus = null;
      for (const entry of issue.history) {
        const actorId = userIdsByEmail.get(entry.by);
        await client.query(
          `INSERT INTO issue_status_history (
             issue_id, changed_by, from_status, to_status, note, created_at
           )
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            issueId,
            actorId,
            previousStatus,
            entry.status,
            entry.note,
            timestampDaysAgo(entry.daysAgo),
          ]
        );
        previousStatus = entry.status;
      }
    }

    return { usersSeeded: userIdsByEmail.size, issuesCreated: createdIssues };
  }, poolOverride);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  seedDatabase()
    .then((result) => {
      console.log(
        `Seed complete: ${result.usersSeeded} demo accounts ready, ${result.issuesCreated} new issues added.`
      );
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
