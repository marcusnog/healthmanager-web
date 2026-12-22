/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { TrialReminderEntry } from './TrialReminderEntry';
export type TrialReminderHistory = {
    /**
     * Worker availability for manual resends; false if disabled or no fresh signal.
     */
    resendAvailable?: boolean;
    items: Array<TrialReminderEntry>;
    totalCount: number;
    page: number;
    pageSize: number;
};

