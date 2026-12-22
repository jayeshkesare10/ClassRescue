import path from 'node:path';
import { AuthUser } from '../types/index.js';
import { LocalRepository } from './localRepository.js';
import { DataRepository } from './repository.js';
import { SupabaseRepository } from './supabaseRepository.js';

let repositoryInstance: DataRepository | null = null;
const demoRepositories = new Map<string, LocalRepository>();

export async function initRepository(): Promise<DataRepository> {
  if (repositoryInstance) return repositoryInstance;

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && supabaseServiceKey && !supabaseUrl.includes('your-project-id')) {
    try {
      const supaRepo = new SupabaseRepository(supabaseUrl, supabaseServiceKey);
      await supaRepo.init();
      repositoryInstance = supaRepo;
      console.log('[ClassRescue DB] Connected to Supabase PostgreSQL.');
      return repositoryInstance;
    } catch (err) {
      console.error('[ClassRescue DB] Supabase connection failed, falling back to Local Demo Store:', err);
    }
  }

  const localRepo = new LocalRepository();
  await localRepo.init();
  repositoryInstance = localRepo;
  console.log('[ClassRescue DB] Running in persistent Local Demo Mode (backend/data/classrescue-store.json).');
  return repositoryInstance;
}

export function getRepository(): DataRepository {
  if (!repositoryInstance) {
    throw new Error('Database repository has not been initialized yet.');
  }
  return repositoryInstance;
}

/**
 * Returns an isolated persistent repository for judge Demo sessions so multiple
 * evaluators never overwrite each other's timetable or production Supabase data.
 */
export async function getRepositoryForUser(user?: AuthUser): Promise<DataRepository> {
  if (user?.isDemo) {
    const safeId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    if (safeId && safeId !== '00000000-0000-4000-8000-00000000d3m0') {
      let repo = demoRepositories.get(safeId);
      if (!repo) {
        repo = new LocalRepository(path.resolve(process.cwd(), 'data', 'demos', `${safeId}.json`));
        await repo.init();
        demoRepositories.set(safeId, repo);
      }
      return repo;
    }
  }
  return getRepository();
}
