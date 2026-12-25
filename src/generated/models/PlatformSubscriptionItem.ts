/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { LocalTrialManagement } from './LocalTrialManagement';
export type PlatformSubscriptionItem = {
    id: string;
    stage: string;
    /**
     * Recorded contract confirmation (payment or card trial start) timestamp for pending rows (signup creation fallback), or subscription creation timestamp for registered rows.
     */
    recordedAt: string;
    plan: string;
    cycle: string;
    status: string;
    clinicName: string | null;
    maskedEmail: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    invitationStatus: string | null;
    /**
     * Stored signup creation timestamp for pending rows; null for registered rows.
     */
    signupCreatedAt?: string | null;
    /**
     * Last successful recorded invitation send for pending rows; does not guarantee email delivery. Null when absent or registered.
     */
    invitationSentAt?: string | null;
    trialManagement?: LocalTrialManagement;
    /**
     * Stored invitation expiration timestamp for pending rows; null when absent or registered.
     */
    invitationExpiresAt?: string | null;
    /**
     * Present only when true: card trial. Never the local test.
     */
    stripeTrial?: boolean;
};

