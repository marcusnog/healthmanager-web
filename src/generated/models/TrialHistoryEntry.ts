/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TrialHistoryEntry = {
    id: string;
    clinicName: string;
    action: TrialHistoryEntry.action;
    recordedAt: string;
    performedBy: string | null;
    days: number | null;
    previousEnd: string | null;
    newEnd: string | null;
};
export namespace TrialHistoryEntry {
    export enum action {
        REACTIVATE = 'reactivate',
        EXTEND = 'extend',
    }
}

