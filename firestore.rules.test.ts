/**
 * Phase 0: Security Test Suite Specification for DGI Algérie Firestore Rules.
 * Covers the "Dirty Dozen" adversarial payloads verifying PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  actorRole: 'anonymous' | 'unverified' | 'pending' | 'agent' | 'responsable' | 'dg' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Elevation to Admin on Registration',
    actorRole: 'pending',
    operation: 'create',
    path: 'users/attacker-uid',
    payload: { uid: 'attacker-uid', role: 'admin', active: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Self-Role Escalation via Update',
    actorRole: 'agent',
    operation: 'update',
    path: 'users/agent-uid',
    payload: { role: 'dg' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Spoofing as Bootstrapped Admin',
    actorRole: 'unverified',
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'PII Blanket Read / List by Non-Admin',
    actorRole: 'dg',
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Shadow / Ghost Field Injection in Declaration',
    actorRole: 'agent',
    operation: 'create',
    path: 'declarations/2026-11_unit-1',
    payload: { isApprovedOverride: true, status: 'brouillon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Agent Direct Validation Bypass',
    actorRole: 'agent',
    operation: 'create',
    path: 'declarations/2026-11_unit-1',
    payload: { status: 'valide' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Author UID Spoofing',
    actorRole: 'agent',
    operation: 'create',
    path: 'declarations/2026-11_unit-1',
    payload: { authorUid: 'other-agent-uid', status: 'brouillon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Terminal State Tampering on Validated Declaration',
    actorRole: 'responsable',
    operation: 'update',
    path: 'declarations/2026-11_unit-validated',
    payload: { status: 'rejete', rejectionReason: 'Late edit' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Responsable Metric Tampering During Approval',
    actorRole: 'responsable',
    operation: 'update',
    path: 'declarations/2026-11_unit-submitted',
    payload: { status: 'valide', popPmReel: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Negative Metric Poisoning',
    actorRole: 'agent',
    operation: 'create',
    path: 'declarations/2026-11_unit-1',
    payload: { popPmReel: -10, status: 'brouillon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Orphaned Unit Reference in Declaration',
    actorRole: 'agent',
    operation: 'create',
    path: 'declarations/2026-11_fake-unit',
    payload: { unitId: 'nonexistent-unit', status: 'brouillon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Audit Log Deletion Attempt',
    actorRole: 'admin',
    operation: 'delete',
    path: 'auditLogs/log-1',
    expected: 'PERMISSION_DENIED',
  },
];
