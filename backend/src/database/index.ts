import { LocalRepository } from './localRepository.js';
import { DataRepository } from './repository.js';
import { SupabaseRepository } from './supabaseRepository.js';

let repositoryInstance: DataRepository | null = null;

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
