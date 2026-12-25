/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CurrentSubscriptionResponse = {
    status: string;
    plan: string | null;
    cycle: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    portalAvailable: boolean;
    /**
     * The Admin may start a checkout now, even if one is already open. False when off or while sales are paused.
     */
    checkoutAvailable: boolean;
    /**
     * An open checkout with a session is awaiting payment or confirmation. Always false when off.
     */
    checkoutPending: boolean;
    /**
     * Enabled billing mode. Omitted when off; clients never infer it.
     */
    mode?: CurrentSubscriptionResponse.mode;
    /**
     * Trial days of this clinic. Present only with checkoutAvailable true.
     */
    trialDays?: number;
    /**
     * Present only when true: card trial running at Stripe. Never the local test.
     */
    stripeTrial?: boolean;
};
export namespace CurrentSubscriptionResponse {
    /**
     * Enabled billing mode. Omitted when off; clients never infer it.
     */
    export enum mode {
        TEST = 'test',
        LIVE = 'live',
    }
}

