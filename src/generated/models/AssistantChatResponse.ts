/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AssistantReport } from './AssistantReport';
import type { AssistantSuggestion } from './AssistantSuggestion';
export type AssistantChatResponse = {
    reply: string;
    reports: Array<AssistantReport>;
    suggestions: Array<AssistantSuggestion>;
};

