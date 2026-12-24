import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';

export interface WfoDatasetFile {
  name: string;
  sizeMB: number;
  downloadUrl: string;
}

export interface WfoReleaseMetadata {
  title: string;
  doi: string;
  doiUrl: string;
  license: string;
  publishedAt: string;
  source: 'zenodo-live' | 'zenodo-fallback';
  files: WfoDatasetFile[];
  localArchivePresent: boolean;
  localArchiveFiles: string[];
}

const FALLBACK_RELEASE: Omit<WfoReleaseMetadata, 'source' | 'localArchivePresent' | 'localArchiveFiles'> = {
  title: 'World Flora Online Plant List December 2026',
  doi: '10.5281/zenodo.25488478',
  doiUrl: 'https://doi.org/10.5281/zenodo.25488478',
  license: 'CC0 1.0',
  publishedAt: '2026-12-21',
  files: [
    {
      name: 'wfo_plantlist_2026-12.zip',
      sizeMB: 134.1,
      downloadUrl: 'https://zenodo.org/records/25488478/files/wfo_plantlist_2026-12.zip?download=1',
    },
    {
      name: 'families_dwc.tar.gz',
      sizeMB: 329.8,
      downloadUrl: 'https://zenodo.org/records/25488478/files/families_dwc.tar.gz?download=1',
    },
    {
      name: 'ipni_to_wfo.csv.gz',
      sizeMB: 12.8,
      downloadUrl: 'https://zenodo.org/records/25488478/files/ipni_to_wfo.csv.gz?download=1',
    },
    {
      name: 'deduplicated_ids_lookup.csv.gz',
      sizeMB: 0.4,
      downloadUrl: 'https://zenodo.org/records/25488478/files/deduplicated_ids_lookup.csv.gz?download=1',
    },
  ],
};

let cachedRelease: { expiresAt: number; data: WfoReleaseMetadata } | null = null;
const LOCAL_WFO_DIR = path.resolve('./data/wfo');

function inspectLocalWfoDir(): string[] {
  if (!fs.existsSync(LOCAL_WFO_DIR)) return [];
  try {
    return fs
      .readdirSync(LOCAL_WFO_DIR)
      .filter((f) => /\.(csv|tsv|gz|zip|tar\.gz|json)$/i.test(f));
  } catch {
    return [];
  }
}

export async function getWfoReleaseMetadata(): Promise<WfoReleaseMetadata> {
  const localFiles = inspectLocalWfoDir();
  const now = Date.now();
  if (cachedRelease && cachedRelease.expiresAt > now) {
    return {
      ...cachedRelease.data,
      localArchivePresent: localFiles.length > 0,
      localArchiveFiles: localFiles,
    };
  }

  try {
    const res = await fetch(
      'https://zenodo.org/api/records?q=%22WFO+Plant+List%22&sort=mostrecent&size=1',
      {
        headers: { 'User-Agent': 'FloraverseBotanicalAtlas/1.0 (open-data botanical atlas)' },
        signal: AbortSignal.timeout(8_000),
      }
    );
    if (!res.ok) throw new Error(`Zenodo HTTP ${res.status}`);
    const payload = (await res.json()) as {
      hits?: {
        hits?: Array<{
          doi?: string;
          doi_url?: string;
          created?: string;
          metadata?: { title?: string; license?: { id?: string } };
          files?: Array<{ key?: string; size?: number; links?: { self?: string } }>;
        }>;
      };
    };
    const hit = payload.hits?.hits?.[0];
    if (!hit?.doi || !hit.files?.length) throw new Error('Empty Zenodo payload');

    const files: WfoDatasetFile[] = hit.files
      .filter((f) => Boolean(f.key && f.links?.self))
      .map((f) => ({
        name: String(f.key),
        sizeMB: Number(((f.size || 0) / 1_000_000).toFixed(1)),
        downloadUrl: String(f.links!.self),
      }))
      .sort((a, b) => a.sizeMB - b.sizeMB);

    const data: WfoReleaseMetadata = {
      title: hit.metadata?.title || FALLBACK_RELEASE.title,
      doi: hit.doi,
      doiUrl: hit.doi_url || FALLBACK_RELEASE.doiUrl,
      license: (hit.metadata?.license?.id || FALLBACK_RELEASE.license).toUpperCase(),
      publishedAt: (hit.created || FALLBACK_RELEASE.publishedAt).slice(0, 10),
      source: 'zenodo-live',
      files,
      localArchivePresent: localFiles.length > 0,
      localArchiveFiles: localFiles,
    };

    cachedRelease = { expiresAt: now + 6 * 3_600_000, data };
    return data;
  } catch {
    return {
      ...FALLBACK_RELEASE,
      source: 'zenodo-fallback',
      localArchivePresent: localFiles.length > 0,
      localArchiveFiles: localFiles,
    };
  }
}

/**
 * Stream-parses a downloaded WFO deduplicated IDs lookup CSV.gz file (e.g. from Zenodo)
 * to build a deprecated-to-accepted WFO identifier crosswalk without requiring any API key.
 */
export async function loadWfoDeprecatedLookupFromGzip(
  filePath: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(LOCAL_WFO_DIR + path.sep) || !fs.existsSync(resolved)) {
    return map;
  }
  const stream = fs.createReadStream(resolved).pipe(zlib.createGunzip());
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let headerSkipped = false;
  for await (const line of rl) {
    if (!headerSkipped) {
      headerSkipped = true;
      continue;
    }
    const cols = line.split(',');
    const deprecatedId = cols[0]?.replace(/"/g, '').trim();
    const canonicalId = cols[1]?.replace(/"/g, '').trim();
    if (deprecatedId?.startsWith('wfo-') && canonicalId?.startsWith('wfo-')) {
      map.set(deprecatedId, canonicalId);
    }
  }
  return map;
}
