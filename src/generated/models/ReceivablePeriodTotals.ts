/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ReceivablePeriodTotals = {
    dateFrom?: string | null;
    dateTo?: string | null;
    /**
     * Original amount of non-cancelled receivables due in the period.
     */
    billed: number;
    /**
     * Gross payments received in the period by payment date.
     */
    received: number;
    /**
     * Current unpaid balance of non-cancelled receivables due in the period.
     */
    outstanding: number;
    /**
     * Accumulated received amount of non-cancelled receivables due in the period, regardless of payment date.
     */
    receivedFromDueAccounts: number;
    /**
     * Outstanding professional share of active paid payments made in the period, excluding settled shares.
     */
    professionalPayoutOutstanding: number;
};

