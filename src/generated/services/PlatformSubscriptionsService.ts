/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { LocalTrialResult } from '../models/LocalTrialResult';
import type { ManageLocalTrialRequest } from '../models/ManageLocalTrialRequest';
import type { PlatformSubscriptionsResponse } from '../models/PlatformSubscriptionsResponse';
import type { ResendTrialReminderRequest } from '../models/ResendTrialReminderRequest';
import type { TrialReminderHistory } from '../models/TrialReminderHistory';
import type { TrialReminderQueued } from '../models/TrialReminderQueued';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class PlatformSubscriptionsService {
    /**
     * @param id
     * @param page
     * @returns TrialReminderHistory Trial reminders, newest first
     * @throws ApiError
     */
    public static listTrialReminders(
        id: string,
        page: number = 1,
    ): CancelablePromise<TrialReminderHistory> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/platform/subscriptions/{id}/reminders',
            path: {
                'id': id,
            },
            query: {
                'page': page,
            },
            errors: {
                400: `Invalid parameters`,
                401: `Authentication required`,
                403: `PlatformAdmin only`,
                404: `Local trial or reminder unavailable`,
            },
        });
    }
    /**
     * @param id
     * @param deliveryId
     * @param requestBody
     * @returns TrialReminderQueued Manual resend queued for the Worker
     * @throws ApiError
     */
    public static resendTrialReminder(
        id: string,
        deliveryId: string,
        requestBody: ResendTrialReminderRequest,
    ): CancelablePromise<TrialReminderQueued> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/platform/subscriptions/{id}/reminders/{deliveryId}/resend',
            path: {
                'id': id,
                'deliveryId': deliveryId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid parameters`,
                401: `Authentication required`,
                403: `PlatformAdmin only`,
                404: `Local trial or reminder unavailable`,
                409: `Reminder changed or is not eligible`,
            },
        });
    }
    /**
     * PlatformAdmin only. Extend a current local trial or reopen an expired one without billing.
     * @param id
     * @param requestBody
     * @returns LocalTrialResult Updated local trial
     * @throws ApiError
     */
    public static manageLocalTrial(
        id: string,
        requestBody: ManageLocalTrialRequest,
    ): CancelablePromise<LocalTrialResult> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/platform/subscriptions/{id}/trial',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid action, revision or days`,
                401: `Authentication required`,
                403: `PlatformAdmin only`,
                404: `Local subscription unavailable`,
                409: `Trial changed or action no longer applicable`,
            },
        });
    }
    /**
     * @param stage
     * @param page
     * @param pageSize
     * @param search Literal case-insensitive clinic name substring, trimmed (maximum 100 characters after trimming)
     * @param plan
     * @param status
     * @param cycle
     * @returns PlatformSubscriptionsResponse OK
     * @throws ApiError
     */
    public static listPlatformSubscriptions(
        stage?: 'pending' | 'registered',
        page: number = 1,
        pageSize: number = 20,
        search?: string,
        plan?: 'essencial' | 'profissional' | 'clinica',
        status?: 'active' | 'past_due' | 'canceled' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'trialing' | 'paused' | 'unknown',
        cycle?: 'monthly' | 'annual',
    ): CancelablePromise<PlatformSubscriptionsResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/platform/subscriptions',
            query: {
                'stage': stage,
                'page': page,
                'pageSize': pageSize,
                'search': search,
                'plan': plan,
                'status': status,
                'cycle': cycle,
            },
            errors: {
                400: `Invalid filters or pagination`,
                401: `Unauthorized`,
                403: `Forbidden`,
            },
        });
    }
}
