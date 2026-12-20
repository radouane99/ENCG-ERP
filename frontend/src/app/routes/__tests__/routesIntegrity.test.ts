import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const FRONTEND_SRC = path.resolve(__dirname, '../../..');
const ROOT_ROUTER_PATH = path.join(FRONTEND_SRC, 'app/routes/RootRouter.tsx');
const STUDENT_ROUTER_PATH = path.join(FRONTEND_SRC, 'app/routes/StudentRouter.tsx');
const PROFESSOR_ROUTER_PATH = path.join(FRONTEND_SRC, 'app/routes/ProfessorRouter.tsx');
const SIDEBAR_PATH = path.join(FRONTEND_SRC, 'shared/components/layout/Sidebar.tsx');
const MOBILE_NAV_PATH = path.join(FRONTEND_SRC, 'shared/components/layout/MobileBottomNav.tsx');

function extractDeclaredRoutes(routerSource: string, prefix = ''): string[] {
  const routes: string[] = [];
  const regex = /<Route\b[^>]*\bpath=["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(routerSource)) !== null) {
    const raw = match[1].trim();
    if (!raw || raw === '*') continue;
    if (raw.startsWith('/')) {
      routes.push(raw);
    } else if (prefix) {
      routes.push(`${prefix}/${raw}`.replace(/\/+/g, '/'));
    } else {
      routes.push(`/${raw}`);
    }
  }
  return routes;
}

function routeMatches(declaredRoute: string, targetPath: string): boolean {
  const cleanTarget = targetPath.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const cleanDeclared = declaredRoute.replace(/\/+$/, '') || '/';

  if (cleanDeclared === cleanTarget) return true;

  if (cleanDeclared.endsWith('/*')) {
    const prefix = cleanDeclared.slice(0, -2);
    return cleanTarget === prefix || cleanTarget.startsWith(`${prefix}/`);
  }

  const declaredParts = cleanDeclared.split('/');
  const targetParts = cleanTarget.split('/');
  if (declaredParts.length !== targetParts.length) return false;

  return declaredParts.every((part, idx) => part.startsWith(':') || part === targetParts[idx]);
}

function extractNavTargets(source: string): string[] {
  const targets = new Set<string>();
  const patterns = [
    /\b(?:path|to|href)\s*:\s*['"](\/[a-zA-Z0-9/_:-]+)['"]/g,
    /\bto=["'](\/[a-zA-Z0-9/_:-]+)["']/g,
  ];
  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(source)) !== null) {
      const candidate = match[1].trim();
      if (!candidate.startsWith('/api/')) {
        targets.add(candidate);
      }
    }
  }
  return Array.from(targets);
}

describe('Anti-404 Route Integrity (Sidebar, MobileNav & Notifications)', () => {
  const declaredRoutes = [
    ...extractDeclaredRoutes(fs.readFileSync(ROOT_ROUTER_PATH, 'utf8'), ''),
    ...extractDeclaredRoutes(fs.readFileSync(STUDENT_ROUTER_PATH, 'utf8'), '/student'),
    ...extractDeclaredRoutes(fs.readFileSync(PROFESSOR_ROUTER_PATH, 'utf8'), '/professor'),
  ];

  it('registers all critical portal & notification routes across Root/Student/Professor routers', () => {
    const criticalRoutes = [
      '/dashboard',
      '/admin/guichet',
      '/admin/document-requests',
      '/admin/clubs-communication',
      '/admin/staff-cards',
      '/admin/grades/edit',
      '/professor/grades/edit',
      '/student/documents',
      '/student/schedule',
      '/student/recommendations',
      '/student/mon-club',
      '/evenements',
    ];

    const missing = criticalRoutes.filter(
      (target) => !declaredRoutes.some((declared) => routeMatches(declared, target))
    );

    expect(missing).toEqual([]);
  });

  it('ensures every Sidebar navigation target matches a declared route', () => {
    const sidebarSource = fs.readFileSync(SIDEBAR_PATH, 'utf8');
    const navTargets = extractNavTargets(sidebarSource);

    expect(navTargets.length).toBeGreaterThan(10);

    const deadLinks = navTargets.filter(
      (target) => !declaredRoutes.some((declared) => routeMatches(declared, target))
    );

    expect(deadLinks).toEqual([]);
  });

  it('ensures every MobileBottomNav target matches a declared route', () => {
    const mobileSource = fs.readFileSync(MOBILE_NAV_PATH, 'utf8');
    const navTargets = extractNavTargets(mobileSource);

    const deadLinks = navTargets.filter(
      (target) => !declaredRoutes.some((declared) => routeMatches(declared, target))
    );

    expect(deadLinks).toEqual([]);
  });
});
