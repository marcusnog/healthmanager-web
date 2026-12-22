/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TrialReminderEntry = {
    id: string;
    revision: string;
    maskedEmail: string | null;
    trialEndsAt: string;
    daysBefore: number;
    manual: boolean;
    recordedAt: string;
    attempts: number;
    lastAttemptAt: string | null;
    sentAt: string | null;
    /**
     * queued, sending, retrying, sent (SMTP accepted), failed, skipped or unknown
     */
    status: string;
    nextAttemptAt: string | null;
    canResend: boolean;
    resendAfter: string | null;
};

