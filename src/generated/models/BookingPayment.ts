/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BookingPayment = {
    amount: number;
    paymentMethod: BookingPayment.paymentMethod;
    isReservationDeposit?: boolean;
};
export namespace BookingPayment {
    export enum paymentMethod {
        CASH = 'Cash',
        PIX = 'Pix',
        CREDIT_CARD = 'CreditCard',
        DEBIT_CARD = 'DebitCard',
        INSURANCE = 'Insurance',
    }
}

