/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ManageLocalTrialRequest = {
    action: ManageLocalTrialRequest.action;
    revision: string;
    days: number;
};
export namespace ManageLocalTrialRequest {
    export enum action {
        EXTEND = 'extend',
        REACTIVATE = 'reactivate',
    }
}

