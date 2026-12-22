/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SubscriptionSignupRequest = {
    attemptId?: string | null;
    adminEmail: string;
    plan: SubscriptionSignupRequest.plan;
    cycle: SubscriptionSignupRequest.cycle;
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

