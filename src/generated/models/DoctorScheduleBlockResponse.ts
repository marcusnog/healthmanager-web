/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type DoctorScheduleBlockResponse = {
    id?: string;
    doctorId?: string;
    doctorName?: string;
    startAt?: string;
    endAt?: string;
    reason?: string | null;
    /**
     * Only returned by POST: active appointments already inside the closed interval.
     */
    conflictingAppointments?: number | null;
};

