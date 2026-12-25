/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SubscriptionSignupRequest = {
    attemptId?: string | null;
    adminEmail: string;
    plan: SubscriptionSignupRequest.plan;
    cycle: SubscriptionSignupRequest.cycle;
    /**
     * Amount in cents shown to the buyer. Required in live; a value different from the catalogue is rejected.
     */
    expectedAmountCents?: number | null;
    /**
     * Trial days shown to the buyer, 0 for immediate charge. Required in live; a value different from the applied one returns 409 trial_changed.
     */
    expectedTrialDays?: number | null;
};
export namespace SubscriptionSignupRequest {
    export enum plan {
        ESSENCIAL = 'essencial',
        PROFISSIONAL = 'profissional',
        CLINICA = 'clinica',
    }
    export enum cycle {
        MONTHLY = 'monthly',
        ANNUAL = 'annual',
    }
}

