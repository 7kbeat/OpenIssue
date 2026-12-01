import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { findUp, isPathInside, toPosix } from '../../src/core/paths.js';
import {
  isSemanticChangeId,
  makeIssueId,
  slugifyTitle,
  suggestChangeId,
} from '../../src/core/id.js';

describe('path helpers', () => {
  it('normalizes Windows and POSIX separators for display', () => {
    expect(toPosix('C:\\repo\\openissue\\issues\\OI.md')).toBe(
      'C:/repo/openissue/issues/OI.md',
    );
    expect(toPosix('/repo/openissue/issues/OI.md')).toBe('/repo/openissue/issues/OI.md');
  });

  it('recognizes descendants without prefix confusion', () => {
    const root = path.resolve('/tmp', 'product');
    expect(isPathInside(path.join(root, 'issues', 'a.md'), root)).toBe(true);
    expect(isPathInside(path.resolve('/tmp', 'product-other', 'a.md'), root)).toBe(false);
    expect(isPathInside(root, root)).toBe(true);
  });

  it('finds a named ancestor from a nested directory', () => {
    const root = path.resolve('/tmp', 'product');
    expect(findUp(path.join(root, 'a', 'b'), ['product'])).toBe(root);
  });
});

describe('identifier helpers', () => {
  it('creates stable date-prefixed issue ids and semantic change ids', () => {
    expect(makeIssueId(new Date('2026-11-20T12:00:00.000Z'))).toMatch(
      /^OI-20261120-[A-Z0-9]{4}$/,
    );
    expect(slugifyTitle('Login / Billing v2')).toBe('login-billing-v2');
    expect(suggestChangeId('Login Flow')).toBe('login-flow');
    expect(suggestChangeId('登录与账单')).toBeNull();
    expect(suggestChangeId('支持 OpenSpec change 命名')).toBeNull();
    expect(suggestChangeId('Café billing')).toBe('cafe-billing');
    expect(suggestChangeId('OI-20261120-ABCD')).toBeNull();
    expect(suggestChangeId('01 add login')).toBeNull();
    expect(suggestChangeId('2026-12-01 add login')).toBeNull();
    expect(isSemanticChangeId('add-billing-login')).toBe(true);
    expect(isSemanticChangeId('2fa-support')).toBe(false);
    expect(isSemanticChangeId('1')).toBe(false);
    expect(isSemanticChangeId('01-add-login')).toBe(false);
    expect(isSemanticChangeId('oi-20261120-abcd')).toBe(false);
    expect(isSemanticChangeId('issue-42')).toBe(false);
  });
});
