/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PaymentResponse = {
    creditRemaining?: number | null;
    creditApplied?: number;
    id?: string;
    receivableId?: string;
    amount?: number;
    paymentMethod?: string;
    paidAt?: string;
    patientName?: string;
    destinationBank?: string | null;
    fundsRecipient?: string;
    clinicRevenueAmount?: number;
    professionalPayableAmount?: number;
};

