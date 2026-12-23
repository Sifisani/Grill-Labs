/** Who may see what. The same rules are used by the screens so the permissions you tick in Team really work. */

interface AccessUser { role?: string; permissions?: string[] }

/** Owners and the developer account manage the business itself (branches, audit log, financial setup). */
export const isOwnerOrDeveloper = (u?: AccessUser | null): boolean =>
    u?.role === 'owner' || u?.role === 'developer';

/** Revenue, projections and profit figures need the "View Analytics" permission (owners always have it). */
export const canViewFinancials = (u?: AccessUser | null): boolean =>
    isOwnerOrDeveloper(u) || !!u?.permissions?.includes('analytics_view');
