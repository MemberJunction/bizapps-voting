/**
 * Remote Operations — magic-link scope gates (vitest)
 *
 * MJ's ExecuteRemoteOperationResolver applies two gates to a scoped or anonymous magic-link session before an operation runs:
 * it refuses the session when the operation's `DisallowMagicLinkScope` is true, and (MJ 6.3.0-edge.3 and later) it refuses it
 * unless the operation sets `AllowScopeLimitedPrincipals`. Only the voter operations may be called by a guest ballot session,
 * so they alone pass both; every other operation (administrator, inspector, trustee) is refused by both, before its own
 * Authorize step.
 */

import { describe, it, expect, vi } from 'vitest';
import type { BaseRemotableOperation } from '@memberjunction/core';

vi.mock('@memberjunction/server', () => ({
    VerifyHostAssertion: () => null,
    BuildSessionClaims: () => ({}),
    MagicLinkKeyManager: class {},
    configInfo: {},
}));

import * as Operations from '../operations/index.js';

type OperationClass = new () => BaseRemotableOperation;

const VOTER_OPERATIONS: ReadonlySet<string> = new Set([
    'GetMyBallotOperation',
    'CastBallotOperation',
    'GetMyParticipationOperation',
    'SubmitProxyOperation',
    'SubmitNominationOperation',
    'GetResultsOperation',
    'VerifyReceiptOperation',
]);

function operationClasses(): Array<[string, OperationClass]> {
    return Object.entries(Operations)
        .filter(([name, value]) => name.endsWith('Operation') && typeof value === 'function')
        .map(([name, value]) => [name, value as unknown as OperationClass]);
}

describe('DisallowMagicLinkScope', () => {
    it('covers all 30 operations', () => {
        expect(operationClasses()).toHaveLength(30);
    });

    it.each(operationClasses().filter(([name]) => VOTER_OPERATIONS.has(name)))(
        '%s admits a guest ballot session',
        (_name, OperationType) => {
            expect(new OperationType().DisallowMagicLinkScope).toBe(false);
        },
    );

    it.each(operationClasses().filter(([name]) => !VOTER_OPERATIONS.has(name)))(
        '%s refuses a guest ballot session at the framework gate',
        (_name, OperationType) => {
            expect(new OperationType().DisallowMagicLinkScope).toBe(true);
        },
    );
});

describe('AllowScopeLimitedPrincipals', () => {
    it('names exactly the seven voter operations', () => {
        const optedIn = operationClasses()
            .filter(([, OperationType]) => new OperationType().AllowScopeLimitedPrincipals === true)
            .map(([name]) => name);
        expect(optedIn.sort()).toEqual([...VOTER_OPERATIONS].sort());
    });

    it.each(operationClasses().filter(([name]) => VOTER_OPERATIONS.has(name)))(
        '%s opts in, so MJ lets a guest ballot session reach its Authorize step',
        (_name, OperationType) => {
            expect(new OperationType().AllowScopeLimitedPrincipals).toBe(true);
        },
    );

    it.each(operationClasses().filter(([name]) => !VOTER_OPERATIONS.has(name)))(
        '%s does not opt in',
        (_name, OperationType) => {
            expect(new OperationType().AllowScopeLimitedPrincipals).not.toBe(true);
        },
    );
});
