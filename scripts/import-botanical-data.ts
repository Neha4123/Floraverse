import 'dotenv/config';
import { BotanicalStore } from '../server/botanicalStore.ts';
import { runBotanicalImport } from '../server/importer.ts';

async function main() {
  const targetArg = Number.parseInt(process.argv[2] || '500', 10);
  const targetCount = Number.isFinite(targetArg) && targetArg > 0 ? targetArg : 500;

  const store = new BotanicalStore();
  console.log(`[Import] Starting WFO Plant List 2026-12 + GBIF import (target: ${targetCount} species)...`);
  console.log(`[Import] Existing indexed species: ${store.getAll().length}`);

  const run = await runBotanicalImport(store, {
    targetCount,
    continent: 'All',
    enrichWikipedia: true,
    includeCurated3DBaseline: store.getAll().length === 0,
    triggeredBy: 'cli-seed-500',
    onProgress: (r) => {
      process.stdout.write(
        `\r[Import] scanned=${r.scanned} rejected=${r.rejectedUnaccepted} dup=${r.skippedDuplicate} status=${r.status}   `
      );
    },
  });

  console.log('\n[Import] Run finished:', {
    status: run.status,
    scanned: run.scanned,
    imported: run.imported,
    updated: run.updated,
    skippedDuplicate: run.skippedDuplicate,
    rejectedUnaccepted: run.rejectedUnaccepted,
    errors: run.errors,
  });
  const stats = store.getStats();
  console.log('[Import] Final DB Stats:', JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error('[Import] Fatal error:', err);
  process.exit(1);
});
