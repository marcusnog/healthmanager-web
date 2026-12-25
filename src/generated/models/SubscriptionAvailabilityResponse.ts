/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SubscriptionAvailabilityResponse = {
    /**
     * New contracts are accepted.
     */
    enabled: boolean;
    registrationByEmail: boolean;
    /**
     * Enabled billing mode. Omitted when off; clients never infer it.
     */
    mode?: SubscriptionAvailabilityResponse.mode;
    /**
     * Generic public trial offer in days. Omitted when off, with sales paused or with no offer.
     */
    trialDays?: number;
};
export namespace SubscriptionAvailabilityResponse {
    /**
     * Enabled billing mode. Omitted when off; clients never infer it.
     */
    export enum mode {
        TEST = 'test',
        LIVE = 'live',
    }
}

