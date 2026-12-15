/**
 * Role checks for the engines. Operations call these in their Authorize step.
 */

import { type UserInfo } from '@memberjunction/core';
import { UserCache } from '@memberjunction/generic-database-provider';
import { UUIDsEqual } from '@memberjunction/global';
import { IsGuestPrincipal } from './principal.js';

export const ADMINISTRATOR_ROLE = 'Voting Administrator';
export const INSPECTOR_ROLE = 'Election Inspector';
function hasRole(user: UserInfo, names: ReadonlyArray<string>): boolean {
    const wanted = names.map((n) => n.toLowerCase());
    return (user.UserRoles ?? []).some((r) => wanted.includes((r.Role ?? '').trim().toLowerCase()));
}

function isSystemUser(user: UserInfo): boolean {
    try {
        const system = UserCache.Instance.GetSystemUser();
        return !!system && !!user.ID && UUIDsEqual(system.ID, user.ID);
    } catch {
        return false;
    }
}

export class VotingAuthorization {
    /**
     * A Voting Administrator or the system user. MJ's Developer and Integration roles do NOT administer elections: the voting tables
     * grant them nothing (docs/voting/security.md), so passing this check without the entity grants would only fail later.
     *
     * A magic-link session (anonymous, or scoped to one resource) is never an administrator, whatever roles its user holds:
     * the link was issued for one resource, not for running elections. MJ refuses such a session at the operation resolver,
     * but an operation is also called in-process (the Voting actions), and this check is what holds there.
     */
    public static IsAdministrator(user: UserInfo): boolean {
        if (IsGuestPrincipal(user)) return false;
        return isSystemUser(user) || hasRole(user, [ADMINISTRATOR_ROLE]);
    }

    /** An Election Inspector (read-mostly oversight). Never a magic-link session, for the same reason as IsAdministrator. */
    public static IsInspector(user: UserInfo): boolean {
        if (IsGuestPrincipal(user)) return false;
        return hasRole(user, [INSPECTOR_ROLE]);
    }
}
