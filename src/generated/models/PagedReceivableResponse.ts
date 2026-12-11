/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ReceivablePeriodTotals } from './ReceivablePeriodTotals';
import type { ReceivableResponse } from './ReceivableResponse';
export type PagedReceivableResponse = {
    periodTotals?: ReceivablePeriodTotals | null;
    items?: Array<ReceivableResponse>;
    page?: number;
    pageSize?: number;
    total?: number;
};

