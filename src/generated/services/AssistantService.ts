/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AssistantChatRequest } from '../models/AssistantChatRequest';
import type { AssistantChatResponse } from '../models/AssistantChatResponse';
import type { AssistantStatus } from '../models/AssistantStatus';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AssistantService {
    /**
     * @returns AssistantStatus OK
     * @throws ApiError
     */
    public static assistantStatus(): CancelablePromise<AssistantStatus> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/assistant/status',
            errors: {
                401: `Authentication required`,
                403: `Clinic administrator required`,
            },
        });
    }
    /**
     * @param requestBody
     * @returns AssistantChatResponse OK
     * @throws ApiError
     */
    public static assistantChat(
        requestBody: AssistantChatRequest,
    ): CancelablePromise<AssistantChatResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/assistant/chat',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid input`,
                401: `Authentication required`,
                403: `Clinic administrator required`,
                429: `Too many requests for this clinic`,
                502: `Model provider failed`,
                503: `Assistant disabled`,
            },
        });
    }
}
