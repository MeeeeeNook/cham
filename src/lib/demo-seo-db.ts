import 'server-only';
import { sql } from 'drizzle-orm';
import { posts, users, workshops } from '@/db';
import { DEMO_GUIDE_AUTHOR } from './demo-guides';
import { REVIEWED_EDITORIAL_SLUGS } from './demo-seo';
/** SQL equivalent of articleIndexable, evaluated before sitemap LIMIT.
 * Joins must be LEFT JOIN workshops by workshop_id and users by author_id.
 * IS TRUE / coalesce preserve semantics when there is no author or workshop. */
export const articleIndexableSql=sql<boolean>`
 ${workshops.demo} IS NOT TRUE AND (
   NOT (${posts.demo} OR ${users.demo} IS TRUE OR ${users.guest} IS TRUE)
   OR (
     ${posts.workshopId} IS NULL
     AND ${posts.slug} IN (${sql.join(REVIEWED_EDITORIAL_SLUGS.map(s=>sql`${s}`),sql`, `)})
     AND ${users.email}=${DEMO_GUIDE_AUTHOR.email}
     AND ${users.name}=${DEMO_GUIDE_AUTHOR.name}
     AND ${users.role}='user'
     AND ${users.locked} IS TRUE AND ${users.demo} IS TRUE AND ${users.guest} IS TRUE
   )
 )`;
