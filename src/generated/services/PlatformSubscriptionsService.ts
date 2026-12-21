/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PlatformSubscriptionsResponse } from '../models/PlatformSubscriptionsResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class PlatformSubscriptionsService {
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
