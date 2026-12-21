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
     * @returns PlatformSubscriptionsResponse OK
     * @throws ApiError
     */
    public static listPlatformSubscriptions(
        stage?: 'pending' | 'registered',
        page: number = 1,
        pageSize: number = 20,
    ): CancelablePromise<PlatformSubscriptionsResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/platform/subscriptions',
            query: {
                'stage': stage,
                'page': page,
                'pageSize': pageSize,
            },
            errors: {
                400: `Invalid stage or pagination`,
                401: `Unauthorized`,
                403: `Forbidden`,
            },
        });
    }
}
