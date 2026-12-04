/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BookingPayment } from './BookingPayment';
export type CreateAppointmentRequest = {
    patientId: string;
    doctorId: string;
    startAt: string;
    durationMinutes?: number;
    notes?: string;
    appointmentTypeId: string;
    amount?: number;
    payments?: Array<BookingPayment>;
};

