import { randomBytes } from 'node:crypto';
import type { NewProject, Project, ProjectInput } from '@vo/shared';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { projects } from '../db/schema.ts';
import { UserError } from './errors.ts';

export const listProjects = (db: Db): Project[] => db.select({ id: projects.id, name: projects.name, description: projects.description, workflow: projects.workflow, repos: projects.repos, template: projects.template, leader: projects.leader }).from(projects).orderBy(projects.createdAt).all();
export function getProject(db: Db, id: string): Project {
  const p = listProjects(db).find(p => p.id === id);
  if (!p) throw new UserError('Không tìm thấy dự án này', 404);
  return p;
}
export function addProject(db: Db, input: NewProject) {
  /* id nằm trong đường dẫn nên để ngắn */
  const id = randomBytes(5).toString('hex');
  db.insert(projects).values({ id, ...input, createdAt: Date.now() }).run(); return id;
}
export function saveProject(db: Db, id: string, input: ProjectInput) { getProject(db, id); db.update(projects).set(input).where(eq(projects.id, id)).run(); }
