/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CurrentSubscriptionResponse } from '../models/CurrentSubscriptionResponse';
import type { SubscriptionAvailabilityResponse } from '../models/SubscriptionAvailabilityResponse';
import type { SubscriptionCheckoutRequest } from '../models/SubscriptionCheckoutRequest';
import type { SubscriptionCheckoutResponse } from '../models/SubscriptionCheckoutResponse';
import type { SubscriptionCompleteRequest } from '../models/SubscriptionCompleteRequest';
import type { SubscriptionPortalResponse } from '../models/SubscriptionPortalResponse';
import type { SubscriptionResendRequest } from '../models/SubscriptionResendRequest';
import type { SubscriptionSignupRequest } from '../models/SubscriptionSignupRequest';
import type { SubscriptionSignupResponse } from '../models/SubscriptionSignupResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class SubscriptionsService {
    /**
     * @returns SubscriptionAvailabilityResponse OK
     * @throws ApiError
     */
    public static subscriptionAvailability(): CancelablePromise<SubscriptionAvailabilityResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/subscriptions/availability',
        });
    }
    /**
     * @param requestBody
     * @returns SubscriptionSignupResponse OK
     * @throws ApiError
     */
    public static subscriptionSignup(
        requestBody: SubscriptionSignupRequest,
    ): CancelablePromise<SubscriptionSignupResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/signups',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid signup, expectedAmountCents diverging or absent in live, or expectedTrialDays absent in live`,
                404: `Billing off or sales paused`,
                409: `Trial conditions changed (code trial_changed)`,
                429: `Too Many Requests`,
                502: `Invalid provider response or provider failure`,
                504: `Provider timeout`,
            },
        });
    }
    /**
     * @param requestBody
     * @returns void
     * @throws ApiError
     */
    public static subscriptionComplete(
        requestBody: SubscriptionCompleteRequest,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/complete',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid request`,
                404: `Billing off`,
                409: `Conflict`,
                429: `Too Many Requests`,
            },
        });
    }
    /**
     * @param requestBody
     * @returns any Accepted
     * @throws ApiError
     */
    public static subscriptionResend(
        requestBody: SubscriptionResendRequest,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/resend',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid request`,
                404: `Billing off`,
                429: `Too Many Requests`,
            },
        });
    }
    /**
     * @returns CurrentSubscriptionResponse OK
     * @throws ApiError
     */
    public static subscriptionCurrent(): CancelablePromise<CurrentSubscriptionResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/subscriptions/current',
            errors: {
                401: `Unauthorized`,
                403: `Forbidden`,
            },
        });
    }
    /**
     * @returns CurrentSubscriptionResponse OK
     * @throws ApiError
     */
    public static subscriptionSync(): CancelablePromise<CurrentSubscriptionResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/sync',
            errors: {
                401: `Unauthorized`,
                403: `Forbidden`,
                404: `Billing off`,
                409: `Concurrent subscription update`,
                429: `Too Many Requests`,
                502: `Invalid subscription state or provider failure`,
                504: `Provider timeout`,
            },
        });
    }
    /**
     * @returns SubscriptionPortalResponse OK
     * @throws ApiError
     */
    public static subscriptionPortal(): CancelablePromise<SubscriptionPortalResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/portal',
            errors: {
                401: `Unauthorized`,
                403: `Forbidden`,
                404: `Billing off or subscription not found`,
                429: `Too Many Requests`,
                502: `Invalid provider response or provider failure`,
                504: `Provider timeout`,
            },
        });
    }
    /**
     * Only while new contracts are accepted. Clinic Admin starts a Stripe checkout for the authenticated clinic (local trial, canceled or incomplete_expired subscription), with a card trial when entitled or immediate charge otherwise. Also allowed with an expired local trial. Never cached.
     * @param requestBody
     * @returns SubscriptionCheckoutResponse OK
     * @throws ApiError
     */
    public static subscriptionCheckout(
        requestBody: SubscriptionCheckoutRequest,
    ): CancelablePromise<SubscriptionCheckoutResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/subscriptions/checkout',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid body, expectedAmountCents or expectedTrialDays absent in live or unauthorized Staging e-mail`,
                401: `Unauthorized`,
                403: `Forbidden`,
                404: `Billing off or sales paused`,
                409: `Clinic not eligible, diverging expectedAmountCents, checkout in progress, payment in confirmation or review, or concurrent update, or trial conditions changed (code trial_changed)`,
                429: `Too Many Requests`,
                502: `Invalid provider response or provider failure`,
                504: `Provider timeout`,
            },
        });
    }
    /**
     * @param stripeSignature
     * @param requestBody
     * @returns any OK
     * @throws ApiError
     */
    public static stripeSubscriptionWebhook(
        stripeSignature: string,
        requestBody: Record<string, any>,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/webhooks/stripe/subscriptions',
            headers: {
                'Stripe-Signature': stripeSignature,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                401: `Invalid signature or mode`,
                404: `Billing off`,
            },
        });
    }
}
