/**
 * Remote Operations — magic-link scope gate (vitest)
 *
 * MJ's ExecuteRemoteOperationResolver refuses a scoped or anonymous magic-link session before running an operation whose
 * `DisallowMagicLinkScope` is true. Only the voter operations may be called by a guest ballot session; every other
 * operation (administrator, inspector, trustee) must refuse one at the framework gate, before its own Authorize step.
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
    it('covers all 29 operations', () => {
        expect(operationClasses()).toHaveLength(29);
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
