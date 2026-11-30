import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_DATA,
  analyzeTriageText,
  buildRedactedReport,
  filterRecords,
  formatBytes,
  inspectTextContent,
  isHtmlLoginOrWarningPage,
  maskPassword,
  maskUser,
  parseGoogleDriveTarget,
  splitHighlightSegments,
} from './triageParser';

test('analyzeTriageText parses sample data accurately', () => {
  const result = analyzeTriageText(SAMPLE_DATA, 'amostra_triagem_osint.log');
  assert.equal(result.stats.totalLines, 16);
  assert.equal(result.stats.valid, 14);
  assert.equal(result.stats.ignored, 2);
  assert.equal(result.stats.distinctServices, 9);
  assert.equal(result.binaryWarning, null);
  assert.equal(result.serviceCounts[0][0], 'github.com');
  assert.equal(result.serviceCounts[0][1], 3);
});

test('analyzeTriageText preserves colons inside password field', () => {
  const result = analyzeTriageText('service.io:alice:p@ss:with:colons\n\n');
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].service, 'service.io');
  assert.equal(result.records[0].user, 'alice');
  assert.equal(result.records[0].pass, 'p@ss:with:colons');
});

test('maskUser and maskPassword redact sensitive fields consistently', () => {
  assert.equal(maskUser('dev.analista@empresa.local'), 'de••••@empresa.local');
  assert.equal(maskUser('carlos.mendes'), 'ca••••s');
  assert.equal(maskUser('abc'), '•••');
  assert.equal(maskPassword('123'), '••••••');
  assert.equal(maskPassword('superlongpassword123456'), '••••••••••••');
});

test('filterRecords filters by scope all, service, and user', () => {
  const {records} = analyzeTriageText(SAMPLE_DATA);
  const byAll = filterRecords(records, 'github', 'all');
  assert.equal(byAll.length, 3);

  const byUser = filterRecords(records, 'ana.silva', 'user');
  assert.equal(byUser.length, 1);
  assert.equal(byUser[0].service, 'portal.corporativo.br');

  const wrongScope = filterRecords(records, 'ana.silva', 'service');
  assert.equal(wrongScope.length, 0);
});

test('splitHighlightSegments splits matched query terms case-insensitively', () => {
  const parts = splitHighlightSegments('GitHub.com', 'hub');
  assert.deepEqual(parts, [
    {text: 'Git', match: false},
    {text: 'Hub', match: true},
    {text: '.com', match: false},
  ]);
});

test('parseGoogleDriveTarget extracts folder, file, doc, sheet, and raw IDs', () => {
  assert.deepEqual(
    parseGoogleDriveTarget('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQr'),
    {id: '1AbCdEfGhIjKlMnOpQr', isFolder: true, isDoc: false, isSheet: false}
  );
  assert.deepEqual(
    parseGoogleDriveTarget('https://drive.google.com/file/d/1XyZ9876543210AbCd/view'),
    {id: '1XyZ9876543210AbCd', isFolder: false, isDoc: false, isSheet: false}
  );
  assert.deepEqual(
    parseGoogleDriveTarget('https://docs.google.com/document/d/1DocIdValue1234567/edit'),
    {id: '1DocIdValue1234567', isFolder: false, isDoc: true, isSheet: false}
  );
  assert.equal(parseGoogleDriveTarget('not a valid drive link!'), null);
  assert.equal(parseGoogleDriveTarget('short'), null);
  assert.deepEqual(parseGoogleDriveTarget('1AbCdEfGhIjKlMnOpQr'), {
    id: '1AbCdEfGhIjKlMnOpQr',
    isFolder: false,
    isDoc: false,
    isSheet: false,
  });
});

test('inspectTextContent detects PDF/ZIP headers and binary extensions', () => {
  assert.equal(inspectTextContent('%PDF-1.7\nbinary...', 'doc.pdf').isBinary, true);
  assert.equal(inspectTextContent('plain:user:pass', 'clean.txt').isBinary, false);
});

test('isHtmlLoginOrWarningPage identifies Google login HTML pages', () => {
  assert.equal(
    isHtmlLoginOrWarningPage('<!DOCTYPE html><html><head><title>Google Drive</title></head></html>'),
    true
  );
  assert.equal(isHtmlLoginOrWarningPage('github.com:user:pass'), false);
});

test('buildRedactedReport omits credentials and formats stats', () => {
  const parsed = analyzeTriageText(SAMPLE_DATA);
  const report = buildRedactedReport({
    sourceLabel: 'Amostra Local',
    fileName: 'amostra.log',
    stats: parsed.stats,
    serviceCounts: parsed.serviceCounts,
    timestamp: '30/11/2026 11:21:00',
  });
  assert.match(report, /Registros reconhecidos: 14/);
  assert.doesNotMatch(report, /Tr@ceDemo2026!/);
  assert.equal(formatBytes(2048), '2.0 KB');
});
