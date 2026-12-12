import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateExternalUrl,
  isPrivateOrReservedIp,
  isPrivateOrReservedIpv4,
  detectSourceFormat,
} from './ssrfGuard';

test('validateExternalUrl accepts valid public HTTPS and HTTP URLs', () => {
  const res1 = validateExternalUrl('https://example.com/data/sales.csv');
  assert.equal(res1.valid, true);
  assert.equal(res1.hostname, 'example.com');

  const res2 = validateExternalUrl('http://api.example.org/v1/items.json?limit=50');
  assert.equal(res2.valid, true);
});

test('validateExternalUrl blocks localhost, .local, .internal, credentials, and non-HTTP schemes', () => {
  assert.equal(validateExternalUrl('http://localhost:3000/secret').valid, false);
  assert.equal(validateExternalUrl('http://127.0.0.1:8080/admin').valid, false);
  assert.equal(validateExternalUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(validateExternalUrl('http://10.0.0.5/db.csv').valid, false);
  assert.equal(validateExternalUrl('http://172.16.0.1/data.json').valid, false);
  assert.equal(validateExternalUrl('http://192.168.1.10/data.csv').valid, false);
  assert.equal(validateExternalUrl('http://metadata.google.internal/computeMetadata').valid, false);
  assert.equal(validateExternalUrl('http://service.internal/feed').valid, false);
  assert.equal(validateExternalUrl('file:///etc/passwd').valid, false);
  assert.equal(validateExternalUrl('ftp://example.com/file.csv').valid, false);
  assert.equal(validateExternalUrl('https://user:pass@example.com/file.csv').valid, false);
  assert.equal(validateExternalUrl('http://2130706433/').valid, false);
  assert.equal(validateExternalUrl('http://0x7f000001/').valid, false);
});

test('isPrivateOrReservedIp blocks IPv6 loopback, ULA, link-local, and IPv4-mapped private IPs', () => {
  assert.equal(isPrivateOrReservedIpv4('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIpv4('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIpv4('169.254.169.254'), true);

  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:10.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('fc00::1'), true);
  assert.equal(isPrivateOrReservedIp('fd12:3456:789a::1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('2606:4700:4700::1111'), false);
});

test('detectSourceFormat detects CSV, XLSX, PDF, DOCX, and JSON accurately', () => {
  assert.equal(detectSourceFormat('https://example.com/export.csv'), 'csv');
  assert.equal(detectSourceFormat('https://docs.google.com/spreadsheets/d/abc/export?format=csv'), 'csv');
  assert.equal(detectSourceFormat('https://example.com/report', 'application/pdf'), 'pdf');
  assert.equal(detectSourceFormat('https://example.com/sheet.xlsx'), 'xlsx');
  assert.equal(
    detectSourceFormat(
      'https://example.com/download',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ),
    'docx'
  );
  assert.equal(detectSourceFormat('https://api.example.com/metrics', 'application/json'), 'json');
});
