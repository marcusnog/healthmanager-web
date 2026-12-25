/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * code and trialDays are present only when the conflict is trial_changed.
 */
export type SubscriptionTrialChangedProblem = {
    status: number;
    code?: SubscriptionTrialChangedProblem.code;
    /**
     * Trial days actually applied; 0 means the charge is immediate.
     */
    trialDays?: number;
    detail: string;
};
export namespace SubscriptionTrialChangedProblem {
    export enum code {
        TRIAL_CHANGED = 'trial_changed',
    }
}

