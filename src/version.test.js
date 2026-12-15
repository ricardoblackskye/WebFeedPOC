import { describe, it, expect } from 'vitest';
import path from 'path';
import fs from 'fs';

describe('package.json version', () => {
  it('reads package.json version correctly', () => {
    const packageJsonPath = path.resolve(process.cwd(), 'package.json');
    const packageJsonContent = fs.readFileSync(packageJsonPath, 'utf8');
    const packageJson = JSON.parse(packageJsonContent);
    expect(packageJson.version).toBeDefined();
  });

  it('validates version format', () => {
    const packageJsonPath = path.resolve(process.cwd(), 'package.json');
    const packageJsonContent = fs.readFileSync(packageJsonPath, 'utf8');
    const packageJson = JSON.parse(packageJsonContent);
    const versionRegex = /^\d+\.\d+\.\d+$/;
    expect(versionRegex.test(packageJson.version)).toBe(true);
  });
});