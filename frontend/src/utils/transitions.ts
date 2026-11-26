import type { ApplicationStage } from '../types/crm';

export const VALID_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
    Wishlist: ['Applied', 'Rejected'],
    Applied: ['Interviewing', 'Rejected'],
    Interviewing: ['Offer', 'Rejected'],
    Offer: ['Rejected'],
    Rejected: ['Applied'], // to re-apply or archive
};

export function canTransition(from: ApplicationStage, to: ApplicationStage): boolean {
    if (from === to) return true;
    return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}