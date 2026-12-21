/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PlatformSubscriptionItem } from './PlatformSubscriptionItem';
import type { PlatformSubscriptionsSummary } from './PlatformSubscriptionsSummary';
export type PlatformSubscriptionsResponse = {
    items: Array<PlatformSubscriptionItem>;
    totalCount: number;
    page: number;
    pageSize: number;
    summary: PlatformSubscriptionsSummary;
};

