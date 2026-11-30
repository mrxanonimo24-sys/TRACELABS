export interface TriageRecord {
  id: number;
  service: string;
  user: string;
  pass: string;
}

export interface TriageStats {
  totalLines: number;
  valid: number;
  ignored: number;
  distinctServices: number;
}

export interface AnalysisResult {
  records: TriageRecord[];
  serviceCounts: [string, number][];
  stats: TriageStats;
  binaryWarning: string | null;
}

export interface DriveTarget {
  id: string;
  isFolder: boolean;
  isDoc: boolean;
  isSheet: boolean;
}

export type SearchScope = 'all' | 'service' | 'user';

export const SAMPLE_DATA = [
  'github.com:dev.analista@empresa.local:Tr@ceDemo2026!',
  'portal.corporativo.br:ana.silva@corp.local:S3nhaFicticia#1',
  'aws.amazon.com:ops-admin@cloud.local:K9#mP2xL8qR!',
  'github.com:sec.auditor@empresa.local:Audit0r_Safe99',
  'vpn.intranet.local:carlos.mendes:VpnT3st#2026',
  'gitlab.interno.local:marina.costa@dev.local:GitLab_Demo77',
  'portal.corporativo.br:suporte.n2@corp.local:Sup0rte#Local2',
  'jira.atlassian.net:pm.projetos@empresa.local:JiraPlan@404',
  'github.com:ci-runner@empresa.local:RunnerToken$88',
  'grafana.monitor.local:noc.viewer@ops.local:Monitor@View1',
  'slack.com:equipe.soc@empresa.local:SocAlert!2026',
  'portal.corporativo.br:financeiro.aud@corp.local:Fin#Check2026',
  'linha_invalida_sem_separador_para_teste_de_triagem',
  'aws.amazon.com:billing-ro@cloud.local:ReadOnly$2026',
  'hub.docker.com:registry.bot@dev.local:D0cker#Pull99',
  'outro_registro_malformado:sem_senha',
].join('\n');

export function formatBytes(bytes: number | string | undefined): string {
  const n = Number(bytes);
  if (!n || Number.isNaN(n)) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let num = n;
  while (num >= 1024 && i < units.length - 1) {
    num /= 1024;
    i++;
  }
  return `${num.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatIsoDate(isoStr: string | undefined): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function maskUser(user: string): string {
  if (!user) return '••••';
  const atIdx = user.indexOf('@');
  if (atIdx > 0) {
    const local = user.slice(0, atIdx);
    const domain = user.slice(atIdx);
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}••••${domain}`;
  }
  if (user.length <= 3) return '•••';
  return `${user.slice(0, 2)}••••${user.slice(-1)}`;
}

export function maskPassword(pass: string): string {
  const len = Math.min(Math.max(pass.length, 6), 12);
  return '•'.repeat(len);
}

export function inspectTextContent(
  text: string,
  fileName = ''
): {isBinary: boolean; reason: string | null} {
  const lowerName = (fileName || '').toLowerCase();
  const binaryExtensions = [
    '.pdf',
    '.docx',
    '.xlsx',
    '.xls',
    '.pptx',
    '.zip',
    '.rar',
    '.7z',
    '.exe',
    '.dll',
    '.bin',
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.webp',
    '.mp3',
    '.mp4',
  ];
  const hasBinaryExt = binaryExtensions.some((ext) => lowerName.endsWith(ext));

  const sample = text.slice(0, 16384);
  let nullCount = 0;
  for (let i = 0; i < sample.length; i++) {
    if (sample.charCodeAt(i) === 0) {
      nullCount++;
    }
  }

  const isPdfHeader = sample.startsWith('%PDF-');
  const isZipHeader = sample.startsWith('PK\x03\x04');

  if (isPdfHeader || isZipHeader || nullCount > 0 || hasBinaryExt) {
    const reason = isPdfHeader
      ? 'Cabeçalho PDF (%PDF-) detectado'
      : isZipHeader
        ? 'Arquivo compactado/Office ZIP (PK..) detectado'
        : nullCount > 0
          ? `${nullCount} byte(s) nulo(s) (\\x00) encontrados`
          : `Extensão binária (${fileName}) detectada`;
    return {isBinary: true, reason};
  }

  return {isBinary: false, reason: null};
}

export function analyzeTriageText(text: string, fileName = ''): AnalysisResult {
  const inspection = inspectTextContent(text, fileName);
  const lines = text.split(/\r?\n/);
  const records: TriageRecord[] = [];
  let ignored = 0;
  const serviceMap = new Map<string, number>();

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx].trim();
    if (!line) continue;

    const first = line.indexOf(':');
    const second = line.indexOf(':', first + 1);

    if (first > 0 && second > first + 1 && line.slice(second + 1).trim().length > 0) {
      const service = line.slice(0, first).trim();
      const user = line.slice(first + 1, second).trim();
      const pass = line.slice(second + 1).trim();

      if (service.length > 240) {
        ignored++;
        continue;
      }

      records.push({
        id: records.length + 1,
        service,
        user,
        pass,
      });

      const normService = service.toLowerCase();
      serviceMap.set(normService, (serviceMap.get(normService) || 0) + 1);
    } else {
      ignored++;
    }
  }

  const serviceCounts = Array.from(serviceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return {
    records,
    serviceCounts,
    stats: {
      totalLines: lines.length,
      valid: records.length,
      ignored,
      distinctServices: serviceMap.size,
    },
    binaryWarning: inspection.isBinary ? inspection.reason : null,
  };
}

export function filterRecords(
  records: TriageRecord[],
  query: string,
  scope: SearchScope
): TriageRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return records;

  return records.filter((r) => {
    if (scope === 'service') return r.service.toLowerCase().includes(q);
    if (scope === 'user') return r.user.toLowerCase().includes(q);
    return r.service.toLowerCase().includes(q) || r.user.toLowerCase().includes(q);
  });
}

export function splitHighlightSegments(
  text: string,
  query: string
): Array<{text: string; match: boolean}> {
  const q = query.trim();
  if (!q) return [{text, match: false}];

  const lowerText = text.toLowerCase();
  const lowerQuery = q.toLowerCase();
  let currentIdx = lowerText.indexOf(lowerQuery);
  if (currentIdx === -1) return [{text, match: false}];

  const segments: Array<{text: string; match: boolean}> = [];
  let lastIndex = 0;

  while (currentIdx !== -1) {
    if (currentIdx > lastIndex) {
      segments.push({text: text.slice(lastIndex, currentIdx), match: false});
    }
    segments.push({
      text: text.slice(currentIdx, currentIdx + q.length),
      match: true,
    });
    lastIndex = currentIdx + q.length;
    currentIdx = lowerText.indexOf(lowerQuery, lastIndex);
  }

  if (lastIndex < text.length) {
    segments.push({text: text.slice(lastIndex), match: false});
  }

  return segments;
}

export function parseGoogleDriveTarget(rawInput: string): DriveTarget | null {
  const clean = (rawInput || '').trim();
  if (!clean) return null;

  const isFolder = /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\//i.test(clean);
  const isDoc = /docs\.google\.com\/document\/d\//i.test(clean);
  const isSheet = /docs\.google\.com\/spreadsheets\/d\//i.test(clean);

  const patterns = [
    /\/folders\/([a-zA-Z0-9_-]{10,})/,
    /\/d\/([a-zA-Z0-9_-]{10,})/,
    /[?&]id=([a-zA-Z0-9_-]{10,})/,
    /^([a-zA-Z0-9_-]{15,})$/,
  ];

  for (const rx of patterns) {
    const match = clean.match(rx);
    if (match && match[1]) {
      return {
        id: match[1],
        isFolder,
        isDoc,
        isSheet,
      };
    }
  }
  return null;
}

export function isHtmlLoginOrWarningPage(text: string): boolean {
  const head = text.slice(0, 900).trim().toLowerCase();
  return (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.includes('accounts.google.com') ||
    head.includes('servicelogin') ||
    head.includes('google drive - page not found') ||
    (head.includes('<head>') &&
      (head.includes('google drive') || head.includes('documentos google')))
  );
}

export function buildRedactedReport(params: {
  sourceLabel: string;
  fileName: string;
  stats: TriageStats;
  serviceCounts: [string, number][];
  timestamp?: string;
}): string {
  const now = params.timestamp || new Date().toLocaleString('pt-BR');
  const lines = [
    '====================================================',
    'TRACE/LAB — RELATÓRIO DE TRIAGEM DEFENSIVA (REDIGIDO)',
    '====================================================',
    `Data da análise: ${now}`,
    `Origem: ${params.sourceLabel}`,
    `Arquivo analisado: ${params.fileName}`,
    `Linhas lidas: ${params.stats.totalLines}`,
    `Registros reconhecidos: ${params.stats.valid}`,
    `Linhas ignoradas: ${params.stats.ignored}`,
    `Serviços distintos: ${params.stats.distinctServices}`,
    '',
    '--- PRINCIPAIS SERVIÇOS IDENTIFICADOS ---',
  ];

  params.serviceCounts.forEach(([srv, count], i) => {
    lines.push(`${i + 1}. ${srv} (${count} ocorrência${count > 1 ? 's' : ''})`);
  });

  lines.push(
    '',
    'NOTA: Nenhuma credencial (usuário ou senha) foi incluída neste relatório.'
  );

  return lines.join('\n');
}
