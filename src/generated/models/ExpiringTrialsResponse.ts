/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ExpiringTrialsSummary } from './ExpiringTrialsSummary';
import type { PlatformSubscriptionItem } from './PlatformSubscriptionItem';
export type ExpiringTrialsResponse = {
    items: Array<PlatformSubscriptionItem>;
    totalCount: number;
    page: number;
    pageSize: number;
    checkedAt: string;
    summary: ExpiringTrialsSummary;
};

