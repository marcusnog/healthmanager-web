/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ClinicAccessResponse = {
    blocked: boolean;
    checkedAt: string;
    trialEndsAt?: string | null;
    /**
     * Days remaining during a local trial reminder window (7, 3 or 1). Null outside these windows.
     */
    trialReminderDays?: number | null;
    /**
     * True only for a blocked clinic Admin while the subscription sandbox is enabled.
     */
    canManageSubscription: boolean;
};

