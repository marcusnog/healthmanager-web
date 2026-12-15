/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GrantApplicationBalanceRequest } from '../models/GrantApplicationBalanceRequest';
import type { PatientApplicationBalanceResponse } from '../models/PatientApplicationBalanceResponse';
import type { PatientApplicationRequest } from '../models/PatientApplicationRequest';
import type { PatientApplicationResponse } from '../models/PatientApplicationResponse';
import type { ReceivableResponse } from '../models/ReceivableResponse';
import type { SellInjectableRequest } from '../models/SellInjectableRequest';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class PatientApplicationsService {
    /**
     * @param patientId
     * @returns PatientApplicationResponse OK
     * @throws ApiError
     */
    public static patientApplicationsList(
        patientId: string,
    ): CancelablePromise<Array<PatientApplicationResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{patientId}/applications',
            path: {
                'patientId': patientId,
            },
        });
    }
    /**
     * @param patientId
     * @param requestBody
     * @returns PatientApplicationResponse OK
     * @throws ApiError
     */
    public static patientApplicationsCreate(
        patientId: string,
        requestBody?: PatientApplicationRequest,
    ): CancelablePromise<PatientApplicationResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{patientId}/applications',
            path: {
                'patientId': patientId,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param patientId
     * @param requestBody
     * @returns ReceivableResponse Pending receivable for a new sale, or the existing receivable on an identical retry.
     * @throws ApiError
     */
    public static patientApplicationsSellInjectable(
        patientId: string,
        requestBody: SellInjectableRequest,
    ): CancelablePromise<ReceivableResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{patientId}/applications/injectable-sales',
            path: {
                'patientId': patientId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid product, due date or sale identifier.`,
                401: `Authentication required.`,
                403: `Requires ClinicAdminOrSecretary, FinanceReceivablesManage and access to Produtos e pacotes.`,
                404: `Active patient or product not found in the clinic.`,
                409: `Sale identifier was already used with different inputs, its receivable is unavailable, or the confirmed catalog terms have changed.`,
            },
        });
    }
    /**
     * @param patientId
     * @returns PatientApplicationBalanceResponse OK
     * @throws ApiError
     */
    public static patientApplicationBalanceList(
        patientId: string,
    ): CancelablePromise<Array<PatientApplicationBalanceResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{patientId}/applications/balance',
            path: {
                'patientId': patientId,
            },
        });
    }
    /**
     * @param patientId
     * @param requestBody
     * @returns PatientApplicationBalanceResponse OK
     * @throws ApiError
     */
    public static patientApplicationBalanceGrant(
        patientId: string,
        requestBody?: GrantApplicationBalanceRequest,
    ): CancelablePromise<Array<PatientApplicationBalanceResponse>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{patientId}/applications/balance',
            path: {
                'patientId': patientId,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
}
