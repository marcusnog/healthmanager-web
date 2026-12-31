/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AccessProfileResponse } from '../models/AccessProfileResponse';
import type { AppointmentResponse } from '../models/AppointmentResponse';
import type { AppointmentTypeRequest } from '../models/AppointmentTypeRequest';
import type { AppointmentTypeResponse } from '../models/AppointmentTypeResponse';
import type { AuthResponse } from '../models/AuthResponse';
import type { BrandingRequest } from '../models/BrandingRequest';
import type { BrandingResponse } from '../models/BrandingResponse';
import type { CepAddressResponse } from '../models/CepAddressResponse';
import type { ChangePasswordRequest } from '../models/ChangePasswordRequest';
import type { CheckoutRequest } from '../models/CheckoutRequest';
import type { CheckoutResponse } from '../models/CheckoutResponse';
import type { ClinicAccessResponse } from '../models/ClinicAccessResponse';
import type { ClinicalCatalogResponse } from '../models/ClinicalCatalogResponse';
import type { ClinicalEntryResponse } from '../models/ClinicalEntryResponse';
import type { ClinicalEntryResponsePagedResult } from '../models/ClinicalEntryResponsePagedResult';
import type { ClinicalRecordAddendumResponse } from '../models/ClinicalRecordAddendumResponse';
import type { ClinicalRecordResponse } from '../models/ClinicalRecordResponse';
import type { CommissionSettings } from '../models/CommissionSettings';
import type { CreateAddendumRequest } from '../models/CreateAddendumRequest';
import type { CreateAppointmentRequest } from '../models/CreateAppointmentRequest';
import type { CreateClinicalEntryRequest } from '../models/CreateClinicalEntryRequest';
import type { CreateClinicalRecordRequest } from '../models/CreateClinicalRecordRequest';
import type { CreateDoctorRequest } from '../models/CreateDoctorRequest';
import type { CreateGroupAppointmentRequest } from '../models/CreateGroupAppointmentRequest';
import type { CreateManagedUserRequest } from '../models/CreateManagedUserRequest';
import type { CreateManualReceivableRequest } from '../models/CreateManualReceivableRequest';
import type { CreatePatientDocumentRequest } from '../models/CreatePatientDocumentRequest';
import type { CreatePatientRequest } from '../models/CreatePatientRequest';
import type { CreatePaymentIntentRequest } from '../models/CreatePaymentIntentRequest';
import type { CreatePaymentRequest } from '../models/CreatePaymentRequest';
import type { CreateScheduleBlockRequest } from '../models/CreateScheduleBlockRequest';
import type { DashboardSummaryResponse } from '../models/DashboardSummaryResponse';
import type { DeleteReceivableRequest } from '../models/DeleteReceivableRequest';
import type { DoctorResponse } from '../models/DoctorResponse';
import type { DoctorScheduleBlockResponse } from '../models/DoctorScheduleBlockResponse';
import type { LoginRequest } from '../models/LoginRequest';
import type { ManagedUserResponse } from '../models/ManagedUserResponse';
import type { NotificationConfigRequest } from '../models/NotificationConfigRequest';
import type { NotificationConfigResponse } from '../models/NotificationConfigResponse';
import type { OwnerSettlementRequest } from '../models/OwnerSettlementRequest';
import type { PackageRequest } from '../models/PackageRequest';
import type { PackageResponse } from '../models/PackageResponse';
import type { PagedAppointmentResponse } from '../models/PagedAppointmentResponse';
import type { PagedAppointmentTypeResponse } from '../models/PagedAppointmentTypeResponse';
import type { PagedDoctorResponse } from '../models/PagedDoctorResponse';
import type { PagedDoctorScheduleBlockResponse } from '../models/PagedDoctorScheduleBlockResponse';
import type { PagedPackageResponse } from '../models/PagedPackageResponse';
import type { PagedPatientResponse } from '../models/PagedPatientResponse';
import type { PagedPaymentResponse } from '../models/PagedPaymentResponse';
import type { PagedProductResponse } from '../models/PagedProductResponse';
import type { PagedReceivableResponse } from '../models/PagedReceivableResponse';
import type { PagedWhatsAppConversationResponse } from '../models/PagedWhatsAppConversationResponse';
import type { PagedWhatsAppMessageResponse } from '../models/PagedWhatsAppMessageResponse';
import type { PatientDocumentResponse } from '../models/PatientDocumentResponse';
import type { PatientPortalAppointmentResponse } from '../models/PatientPortalAppointmentResponse';
import type { PatientPortalAuthResponse } from '../models/PatientPortalAuthResponse';
import type { PatientPortalLoginRequest } from '../models/PatientPortalLoginRequest';
import type { PatientPortalProfileResponse } from '../models/PatientPortalProfileResponse';
import type { PatientPortalReceivableResponse } from '../models/PatientPortalReceivableResponse';
import type { PatientRegistrationResponse } from '../models/PatientRegistrationResponse';
import type { PatientResponse } from '../models/PatientResponse';
import type { PaymentGatewayConfigRequest } from '../models/PaymentGatewayConfigRequest';
import type { PaymentGatewayConfigResponse } from '../models/PaymentGatewayConfigResponse';
import type { PaymentIntentPagedResult } from '../models/PaymentIntentPagedResult';
import type { PaymentIntentResponse } from '../models/PaymentIntentResponse';
import type { PaymentResponse } from '../models/PaymentResponse';
import type { ProductRequest } from '../models/ProductRequest';
import type { ProductResponse } from '../models/ProductResponse';
import type { ProfessionalSettlementRequest } from '../models/ProfessionalSettlementRequest';
import type { ProfessionalSettlementResponse } from '../models/ProfessionalSettlementResponse';
import type { ReceivableResponse } from '../models/ReceivableResponse';
import type { RefreshTokenRequest } from '../models/RefreshTokenRequest';
import type { SaveClinicalCatalogRequest } from '../models/SaveClinicalCatalogRequest';
import type { SendWhatsAppMessageRequest } from '../models/SendWhatsAppMessageRequest';
import type { SettlementResponse } from '../models/SettlementResponse';
import type { TenantIntegrationResponse } from '../models/TenantIntegrationResponse';
import type { TenantSettingsResponse } from '../models/TenantSettingsResponse';
import type { UpdateAppointmentRequest } from '../models/UpdateAppointmentRequest';
import type { UpdateAppointmentStatusRequest } from '../models/UpdateAppointmentStatusRequest';
import type { UpdateClinicalRecordRequest } from '../models/UpdateClinicalRecordRequest';
import type { UpdateDoctorRequest } from '../models/UpdateDoctorRequest';
import type { UpdateManagedUserRequest } from '../models/UpdateManagedUserRequest';
import type { UpdatePatientRequest } from '../models/UpdatePatientRequest';
import type { UpdateTenantSettingsRequest } from '../models/UpdateTenantSettingsRequest';
import type { UploadPatientDocumentForm } from '../models/UploadPatientDocumentForm';
import type { WhatsAppConfigRequest } from '../models/WhatsAppConfigRequest';
import type { WhatsAppConfigResponse } from '../models/WhatsAppConfigResponse';
import type { WhatsAppMessageResponse } from '../models/WhatsAppMessageResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class DefaultService {
    /**
     * @param id
     * @param requestBody
     * @returns void
     * @throws ApiError
     */
    public static receivablesDelete(
        id: string,
        requestBody: DeleteReceivableRequest,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/financial/receivables/{id}/delete',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                429: `Muitas tentativas de confirmação`,
            },
        });
    }
    /**
     * Soft delete an unsettled payment and recalculate the receivable balance. Requires FinanceReceivablesManage. Does not refund a gateway charge.
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static paymentsDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/financial/payments/{id}',
            path: {
                'id': id,
            },
            errors: {
                400: `Settled payment or inconsistent balance`,
                403: `Permission denied`,
                404: `Payment not found`,
                409: `Concurrent update`,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsUpdateStatus(
        id: string,
        requestBody: UpdateAppointmentStatusRequest,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/appointments/{id}/status',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * Staff access for the authenticated clinic. Expired local trials receive 403 subscription_required on protected CRM requests. With subscription billing enabled, canceled, unpaid, incomplete_expired or paused Stripe links are also reported as blocked, with trialEndsAt and trialReminderDays null; blocked true with trialEndsAt null means a subscription restriction. Authentication remains available.
     * @returns ClinicAccessResponse Current access, never cached
     * @throws ApiError
     */
    public static authClinicAccess(): CancelablePromise<ClinicAccessResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/auth/clinic-access',
            errors: {
                401: `Authentication required`,
                403: `Clinic staff only`,
            },
        });
    }
    /**
     * @param requestBody
     * @returns AuthResponse OK
     * @throws ApiError
     */
    public static authLogin(
        requestBody: LoginRequest,
    ): CancelablePromise<AuthResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/auth/login',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns AuthResponse OK
     * @throws ApiError
     */
    public static authRefresh(
        requestBody: RefreshTokenRequest,
    ): CancelablePromise<AuthResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/auth/refresh',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns void
     * @throws ApiError
     */
    public static authLogout(
        requestBody: RefreshTokenRequest,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/auth/logout',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns void
     * @throws ApiError
     */
    public static authChangePassword(
        requestBody: ChangePasswordRequest,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/auth/change-password',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param cep
     * @returns CepAddressResponse Endereco encontrado via ViaCEP
     * @throws ApiError
     */
    public static addressFindByCep(
        cep: string,
    ): CancelablePromise<CepAddressResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/address/cep/{cep}',
            path: {
                'cep': cep,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @param sortBy
     * @param sortDirection
     * @param email
     * @param healthInsurance
     * @returns PagedPatientResponse OK
     * @throws ApiError
     */
    public static patientsList(
        page: number = 1,
        pageSize: number = 20,
        search?: string,
        sortBy?: string,
        sortDirection?: string,
        email?: string,
        healthInsurance?: string,
    ): CancelablePromise<PagedPatientResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients',
            query: {
                'page': page,
                'pageSize': pageSize,
                'search': search,
                'sortBy': sortBy,
                'sortDirection': sortDirection,
                'email': email,
                'healthInsurance': healthInsurance,
            },
        });
    }
    /**
     * @param requestBody
     * @returns PatientResponse Created
     * @throws ApiError
     */
    public static patientsCreate(
        requestBody: CreatePatientRequest,
    ): CancelablePromise<PatientResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * Read the current clinic patient's registration details
     * @param id
     * @returns PatientRegistrationResponse OK
     * @throws ApiError
     */
    public static patientsGetRegistration(
        id: string,
    ): CancelablePromise<PatientRegistrationResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{id}',
            path: {
                'id': id,
            },
            errors: {
                404: `Patient not found in the current clinic`,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns PatientResponse OK
     * @throws ApiError
     */
    public static patientsUpdate(
        id: string,
        requestBody: UpdatePatientRequest,
    ): CancelablePromise<PatientResponse> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/patients/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * ClinicAdmin only. Rejects patients with outstanding non-cancelled receivables.
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static patientsDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/patients/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns string OK
     * @throws ApiError
     */
    public static patientsRegenerateAccessToken(
        id: string,
    ): CancelablePromise<string> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{id}/access-token/regenerate',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns PatientDocumentResponse OK
     * @throws ApiError
     */
    public static patientsDocumentsList(
        id: string,
    ): CancelablePromise<Array<PatientDocumentResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{id}/documents',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns PatientDocumentResponse OK
     * @throws ApiError
     */
    public static patientsDocumentsCreate(
        id: string,
        requestBody: CreatePatientDocumentRequest,
    ): CancelablePromise<PatientDocumentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{id}/documents',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @param formData
     * @returns PatientDocumentResponse OK
     * @throws ApiError
     */
    public static patientsDocumentsUpload(
        id: string,
        formData: UploadPatientDocumentForm,
    ): CancelablePromise<PatientDocumentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/patients/{id}/documents/upload',
            path: {
                'id': id,
            },
            formData: formData,
            mediaType: 'multipart/form-data',
        });
    }
    /**
     * @param id
     * @param documentId
     * @returns binary OK
     * @throws ApiError
     */
    public static patientsDocumentsDownload(
        id: string,
        documentId: string,
    ): CancelablePromise<Blob> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{id}/documents/{documentId}/download',
            path: {
                'id': id,
                'documentId': documentId,
            },
        });
    }
    /**
     * @param id
     * @param documentId
     * @returns void
     * @throws ApiError
     */
    public static patientsDocumentsDelete(
        id: string,
        documentId: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/patients/{id}/documents/{documentId}',
            path: {
                'id': id,
                'documentId': documentId,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param doctorId
     * @param from
     * @param to
     * @returns PagedDoctorScheduleBlockResponse OK
     * @throws ApiError
     */
    public static doctorScheduleBlocksList(
        page: number = 1,
        pageSize: number = 100,
        doctorId?: string,
        from?: string,
        to?: string,
    ): CancelablePromise<PagedDoctorScheduleBlockResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/doctor-schedule-blocks',
            query: {
                'page': page,
                'pageSize': pageSize,
                'doctorId': doctorId,
                'from': from,
                'to': to,
            },
        });
    }
    /**
     * @param requestBody
     * @returns DoctorScheduleBlockResponse Created
     * @throws ApiError
     */
    public static doctorScheduleBlocksCreate(
        requestBody: CreateScheduleBlockRequest,
    ): CancelablePromise<DoctorScheduleBlockResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/doctor-schedule-blocks',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static doctorScheduleBlocksDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/doctor-schedule-blocks/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @returns PagedDoctorResponse OK
     * @throws ApiError
     */
    public static doctorsList(
        page: number = 1,
        pageSize: number = 20,
        search?: string,
    ): CancelablePromise<PagedDoctorResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/doctors',
            query: {
                'Page': page,
                'PageSize': pageSize,
                'Search': search,
            },
        });
    }
    /**
     * @param requestBody
     * @returns DoctorResponse Created
     * @throws ApiError
     */
    public static doctorsCreate(
        requestBody: CreateDoctorRequest,
    ): CancelablePromise<DoctorResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/doctors',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns DoctorResponse OK
     * @throws ApiError
     */
    public static doctorsUpdate(
        id: string,
        requestBody: UpdateDoctorRequest,
    ): CancelablePromise<DoctorResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/doctors/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static doctorsDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/doctors/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param date
     * @param doctorId
     * @param status
     * @param dateFrom
     * @param dateTo
     * @returns PagedAppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsList(
        page: number = 1,
        pageSize: number = 20,
        date?: string,
        doctorId?: string,
        status?: 'Scheduled' | 'Confirmed' | 'Cancelled' | 'Completed' | 'NoShow' | 'InProgress',
        dateFrom?: string,
        dateTo?: string,
    ): CancelablePromise<PagedAppointmentResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/appointments',
            query: {
                'page': page,
                'pageSize': pageSize,
                'date': date,
                'doctorId': doctorId,
                'status': status,
                'dateFrom': dateFrom,
                'dateTo': dateTo,
            },
        });
    }
    /**
     * @param requestBody
     * @returns AppointmentResponse Created
     * @throws ApiError
     */
    public static appointmentsCreate(
        requestBody: CreateAppointmentRequest,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns AppointmentResponse Created
     * @throws ApiError
     */
    public static appointmentsCreateGroup(
        requestBody: CreateGroupAppointmentRequest,
    ): CancelablePromise<Array<AppointmentResponse>> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/group',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsConfirm(
        id: string,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{id}/confirm',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsCancel(
        id: string,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{id}/cancel',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsInProgress(
        id: string,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{id}/in-progress',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsComplete(
        id: string,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{id}/complete',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsNoShow(
        id: string,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{id}/no-show',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static appointmentsDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/appointments/{id}',
            path: {
                'id': id,
            },
            errors: {
                400: `Appointment has protected clinical or financial records`,
                404: `Appointment not found`,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns AppointmentResponse OK
     * @throws ApiError
     */
    public static appointmentsUpdate(
        id: string,
        requestBody: UpdateAppointmentRequest,
    ): CancelablePromise<AppointmentResponse> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/appointments/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @returns PagedAppointmentTypeResponse OK
     * @throws ApiError
     */
    public static appointmentTypesList(
        page: number = 1,
        pageSize: number = 20,
        search?: string,
    ): CancelablePromise<PagedAppointmentTypeResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/appointment-types',
            query: {
                'page': page,
                'pageSize': pageSize,
                'search': search,
            },
        });
    }
    /**
     * @param requestBody
     * @returns AppointmentTypeResponse Created
     * @throws ApiError
     */
    public static appointmentTypesCreate(
        requestBody: AppointmentTypeRequest,
    ): CancelablePromise<AppointmentTypeResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointment-types',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns AppointmentTypeResponse OK
     * @throws ApiError
     */
    public static appointmentTypesUpdate(
        id: string,
        requestBody: AppointmentTypeRequest,
    ): CancelablePromise<AppointmentTypeResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/appointment-types/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static appointmentTypesDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/appointment-types/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * Doctors see only their own receivables. Request a period to include totals before pagination and table filters.
     * @param page
     * @param pageSize
     * @param status
     * @param dateFrom
     * @param dateTo
     * @param patientName
     * @param period CurrentMonth uses the clinic calendar month. Custom uses dateFrom and dateTo, allowing open-ended ranges.
     * @returns PagedReceivableResponse OK
     * @throws ApiError
     */
    public static receivablesList(
        page: number = 1,
        pageSize: number = 20,
        status?: 'Pending' | 'Partial' | 'Paid',
        dateFrom?: string,
        dateTo?: string,
        patientName?: string,
        period?: 'CurrentMonth' | 'Custom',
    ): CancelablePromise<PagedReceivableResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/financial/receivables',
            query: {
                'page': page,
                'pageSize': pageSize,
                'status': status,
                'dateFrom': dateFrom,
                'dateTo': dateTo,
                'patientName': patientName,
                'period': period,
            },
        });
    }
    /**
     * @param patientId
     * @returns number Available patient credit in BRL
     * @throws ApiError
     */
    public static patientCredit(
        patientId: string,
    ): CancelablePromise<number> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/financial/patients/{patientId}/credit',
            path: {
                'patientId': patientId,
            },
        });
    }
    /**
     * @param requestBody
     * @returns ReceivableResponse Created
     * @throws ApiError
     */
    public static receivablesManual(
        requestBody: CreateManualReceivableRequest,
    ): CancelablePromise<ReceivableResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/financial/receivables/manual',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param receivableId
     * @param dateFrom
     * @param dateTo
     * @param destinationBank
     * @returns PagedPaymentResponse OK
     * @throws ApiError
     */
    public static paymentsList(
        page: number = 1,
        pageSize: number = 20,
        receivableId?: string,
        dateFrom?: string,
        dateTo?: string,
        destinationBank?: string,
    ): CancelablePromise<PagedPaymentResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/financial/payments',
            query: {
                'Page': page,
                'PageSize': pageSize,
                'ReceivableId': receivableId,
                'DateFrom': dateFrom,
                'DateTo': dateTo,
                'DestinationBank': destinationBank,
            },
        });
    }
    /**
     * @param requestBody
     * @returns PaymentResponse Created
     * @throws ApiError
     */
    public static paymentsCreate(
        requestBody: CreatePaymentRequest,
    ): CancelablePromise<PaymentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/financial/payments',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param doctorId
     * @returns DashboardSummaryResponse OK
     * @throws ApiError
     */
    public static dashboardSummary(
        doctorId?: string,
    ): CancelablePromise<DashboardSummaryResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/dashboard/summary',
            query: {
                'doctorId': doctorId,
            },
        });
    }
    /**
     * @param requestBody
     * @returns PatientPortalAuthResponse OK
     * @throws ApiError
     */
    public static portalAuth(
        requestBody: PatientPortalLoginRequest,
    ): CancelablePromise<PatientPortalAuthResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/portal/auth',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @returns PatientPortalProfileResponse OK
     * @throws ApiError
     */
    public static portalMe(): CancelablePromise<PatientPortalProfileResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/portal/me',
        });
    }
    /**
     * @returns PatientPortalAppointmentResponse OK
     * @throws ApiError
     */
    public static portalAppointments(): CancelablePromise<Array<PatientPortalAppointmentResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/portal/appointments',
        });
    }
    /**
     * @returns PatientPortalReceivableResponse OK
     * @throws ApiError
     */
    public static portalReceivables(): CancelablePromise<Array<PatientPortalReceivableResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/portal/receivables',
        });
    }
    /**
     * @returns PatientDocumentResponse OK
     * @throws ApiError
     */
    public static portalDocuments(): CancelablePromise<Array<PatientDocumentResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/portal/documents',
        });
    }
    /**
     * @returns TenantSettingsResponse OK
     * @throws ApiError
     */
    public static tenantSettingsGet(): CancelablePromise<TenantSettingsResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/tenant/settings',
        });
    }
    /**
     * @param requestBody
     * @returns TenantSettingsResponse OK
     * @throws ApiError
     */
    public static tenantSettingsUpdate(
        requestBody: UpdateTenantSettingsRequest,
    ): CancelablePromise<TenantSettingsResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/tenant/settings',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param appointmentId
     * @returns ClinicalRecordResponse OK
     * @throws ApiError
     */
    public static clinicalRecordGet(
        appointmentId: string,
    ): CancelablePromise<ClinicalRecordResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/appointments/{appointmentId}/clinical-record',
            path: {
                'appointmentId': appointmentId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
                404: `Not Found`,
            },
        });
    }
    /**
     * @param appointmentId
     * @param requestBody
     * @returns ClinicalRecordResponse Created
     * @throws ApiError
     */
    public static clinicalRecordCreate(
        appointmentId: string,
        requestBody: CreateClinicalRecordRequest,
    ): CancelablePromise<ClinicalRecordResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{appointmentId}/clinical-record',
            path: {
                'appointmentId': appointmentId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @param requestBody
     * @returns ClinicalRecordResponse OK
     * @throws ApiError
     */
    public static clinicalRecordUpdate(
        appointmentId: string,
        requestBody: UpdateClinicalRecordRequest,
    ): CancelablePromise<ClinicalRecordResponse> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/appointments/{appointmentId}/clinical-record',
            path: {
                'appointmentId': appointmentId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @returns ClinicalRecordResponse OK
     * @throws ApiError
     */
    public static clinicalRecordFinalize(
        appointmentId: string,
    ): CancelablePromise<ClinicalRecordResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{appointmentId}/clinical-record/finalize',
            path: {
                'appointmentId': appointmentId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @returns ClinicalRecordResponse OK
     * @throws ApiError
     */
    public static clinicalRecordReopen(
        appointmentId: string,
    ): CancelablePromise<ClinicalRecordResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{appointmentId}/clinical-record/reopen',
            path: {
                'appointmentId': appointmentId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @param requestBody
     * @returns ClinicalRecordAddendumResponse Created
     * @throws ApiError
     */
    public static clinicalRecordAddAddendum(
        appointmentId: string,
        requestBody: CreateAddendumRequest,
    ): CancelablePromise<ClinicalRecordAddendumResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{appointmentId}/clinical-record/addendum',
            path: {
                'appointmentId': appointmentId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @returns ClinicalRecordAddendumResponse OK
     * @throws ApiError
     */
    public static clinicalRecordListAddendums(
        appointmentId: string,
    ): CancelablePromise<Array<ClinicalRecordAddendumResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/appointments/{appointmentId}/clinical-record/addendums',
            path: {
                'appointmentId': appointmentId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param patientId
     * @returns ClinicalRecordResponse OK
     * @throws ApiError
     */
    public static clinicalRecordListByPatient(
        patientId: string,
    ): CancelablePromise<Array<ClinicalRecordResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{patientId}/clinical-records',
            path: {
                'patientId': patientId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param receivableId
     * @param status
     * @returns PaymentIntentPagedResult OK
     * @throws ApiError
     */
    public static paymentIntentList(
        page: number = 1,
        pageSize: number = 20,
        receivableId?: string,
        status?: string,
    ): CancelablePromise<PaymentIntentPagedResult> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/payment-intents',
            query: {
                'page': page,
                'pageSize': pageSize,
                'receivableId': receivableId,
                'status': status,
            },
        });
    }
    /**
     * @param requestBody
     * @returns PaymentIntentResponse Created
     * @throws ApiError
     */
    public static paymentIntentCreate(
        requestBody: CreatePaymentIntentRequest,
    ): CancelablePromise<PaymentIntentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/payment-intents',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns PaymentIntentResponse OK
     * @throws ApiError
     */
    public static paymentIntentConfirm(
        id: string,
    ): CancelablePromise<PaymentIntentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/payment-intents/{id}/confirm',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @returns PaymentIntentResponse OK
     * @throws ApiError
     */
    public static paymentIntentCancel(
        id: string,
    ): CancelablePromise<PaymentIntentResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/payment-intents/{id}/cancel',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param requestBody
     * @returns CheckoutResponse Created
     * @throws ApiError
     */
    public static checkoutCreate(
        requestBody: CheckoutRequest,
    ): CancelablePromise<CheckoutResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/checkout',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns CheckoutResponse Created
     * @throws ApiError
     */
    public static portalCheckoutCreate(
        requestBody: CheckoutRequest,
    ): CancelablePromise<CheckoutResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/portal/checkout',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param id
     * @returns CheckoutResponse OK
     * @throws ApiError
     */
    public static checkoutGet(
        id: string,
    ): CancelablePromise<CheckoutResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/checkout/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @returns PagedWhatsAppConversationResponse OK
     * @throws ApiError
     */
    public static whatsappConversationsList(
        page: number = 1,
        pageSize: number = 20,
        search?: string | null,
    ): CancelablePromise<PagedWhatsAppConversationResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/whatsapp/conversations',
            query: {
                'Page': page,
                'PageSize': pageSize,
                'Search': search,
            },
        });
    }
    /**
     * Pass page or pageSize for a paged response. During rollout, omitting both returns the latest 50 messages as a chronological legacy array.
     * @param phone
     * @param page
     * @param pageSize
     * @returns PagedWhatsAppMessageResponse OK
     * @throws ApiError
     */
    public static whatsappMessagesList(
        phone: string,
        page: number = 1,
        pageSize: number = 50,
    ): CancelablePromise<PagedWhatsAppMessageResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/whatsapp/conversations/{phone}/messages',
            path: {
                'phone': phone,
            },
            query: {
                'page': page,
                'pageSize': pageSize,
            },
        });
    }
    /**
     * @param phone
     * @param requestBody
     * @returns WhatsAppMessageResponse OK
     * @throws ApiError
     */
    public static whatsappMessageSend(
        phone: string,
        requestBody: SendWhatsAppMessageRequest,
    ): CancelablePromise<WhatsAppMessageResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/whatsapp/conversations/{phone}/messages',
            path: {
                'phone': phone,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @returns TenantIntegrationResponse OK
     * @throws ApiError
     */
    public static tenantIntegrationGet(): CancelablePromise<TenantIntegrationResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/tenant/integration',
        });
    }
    /**
     * @param requestBody
     * @returns WhatsAppConfigResponse OK
     * @throws ApiError
     */
    public static tenantIntegrationWhatsappUpsert(
        requestBody: WhatsAppConfigRequest,
    ): CancelablePromise<WhatsAppConfigResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/tenant/integration/whatsapp',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns PaymentGatewayConfigResponse OK
     * @throws ApiError
     */
    public static tenantIntegrationPaymentGatewayUpsert(
        requestBody: PaymentGatewayConfigRequest,
    ): CancelablePromise<PaymentGatewayConfigResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/tenant/integration/payment-gateway',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns NotificationConfigResponse OK
     * @throws ApiError
     */
    public static tenantIntegrationNotificationUpsert(
        requestBody: NotificationConfigRequest,
    ): CancelablePromise<NotificationConfigResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/tenant/integration/notification',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns BrandingResponse OK
     * @throws ApiError
     */
    public static tenantIntegrationBrandingUpsert(
        requestBody: BrandingRequest,
    ): CancelablePromise<BrandingResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/tenant/integration/branding',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param provider
     * @param xClinicId
     * @param requestBody
     * @returns any OK
     * @throws ApiError
     */
    public static webhookPaymentReceive(
        provider: string,
        xClinicId: string,
        requestBody: Record<string, any>,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/webhooks/payments/{provider}',
            path: {
                'provider': provider,
            },
            headers: {
                'X-Clinic-Id': xClinicId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Invalid signature or payload`,
            },
        });
    }
    /**
     * @returns ProfessionalSettlementResponse OK
     * @throws ApiError
     */
    public static professionalSettlementsList(): CancelablePromise<Array<ProfessionalSettlementResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/financial/professional-settlements',
        });
    }
    /**
     * @param requestBody
     * @returns SettlementResponse OK
     * @throws ApiError
     */
    public static professionalSettlementsCreate(
        requestBody: ProfessionalSettlementRequest,
    ): CancelablePromise<SettlementResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/financial/professional-settlements',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns SettlementResponse OK
     * @throws ApiError
     */
    public static ownerSettlementsCreate(
        requestBody: OwnerSettlementRequest,
    ): CancelablePromise<SettlementResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/financial/owner-settlements',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns ProductResponse OK
     * @throws ApiError
     */
    public static productsCreate(
        requestBody: ProductRequest,
    ): CancelablePromise<ProductResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/products',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @returns PagedProductResponse OK
     * @throws ApiError
     */
    public static productsList(
        page: number = 1,
        pageSize: number = 20,
        search?: string,
    ): CancelablePromise<PagedProductResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/products',
            query: {
                'page': page,
                'pageSize': pageSize,
                'search': search,
            },
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static productsDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/products/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns ProductResponse OK
     * @throws ApiError
     */
    public static productsUpdate(
        id: string,
        requestBody: ProductRequest,
    ): CancelablePromise<ProductResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/products/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param requestBody
     * @returns PackageResponse OK
     * @throws ApiError
     */
    public static packagesCreate(
        requestBody: PackageRequest,
    ): CancelablePromise<PackageResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/packages',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param page
     * @param pageSize
     * @param search
     * @returns PagedPackageResponse OK
     * @throws ApiError
     */
    public static packagesList(
        page: number = 1,
        pageSize: number = 20,
        search?: string,
    ): CancelablePromise<PagedPackageResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/packages',
            query: {
                'page': page,
                'pageSize': pageSize,
                'search': search,
            },
        });
    }
    /**
     * @param id
     * @returns void
     * @throws ApiError
     */
    public static packagesDelete(
        id: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/packages/{id}',
            path: {
                'id': id,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns PackageResponse OK
     * @throws ApiError
     */
    public static packagesUpdate(
        id: string,
        requestBody: PackageRequest,
    ): CancelablePromise<PackageResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/packages/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * Private Evolution webhook. Requires the dedicated Bearer token and configured instance. Maximum 1 MiB.
     * @param requestBody
     * @returns any Accepted
     * @throws ApiError
     */
    public static whatsappEvolutionWebhookReceive(
        requestBody: {
            event: 'messages.upsert';
            instance: string;
            data: Record<string, any>;
        },
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/whatsapp/webhook/evolution',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Malformed JSON`,
                401: `Invalid token or instance`,
                413: `Body too large`,
                503: `Integration unavailable`,
            },
        });
    }
    /**
     * @param hubMode
     * @param hubVerifyToken
     * @param hubChallenge
     * @returns string Challenge
     * @throws ApiError
     */
    public static whatsappWebhookVerify(
        hubMode: string,
        hubVerifyToken: string,
        hubChallenge: string,
    ): CancelablePromise<string> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/whatsapp/webhook',
            query: {
                'hub.mode': hubMode,
                'hub.verify_token': hubVerifyToken,
                'hub.challenge': hubChallenge,
            },
            errors: {
                401: `Invalid challenge`,
            },
        });
    }
    /**
     * Native Meta envelope; HMAC SHA256 of raw body required. No legacy clinicId/appointmentId DTO. Maximum 1 MiB.
     * @param xHubSignature256
     * @param requestBody
     * @returns any Accepted
     * @throws ApiError
     */
    public static whatsappWebhookReceive(
        xHubSignature256: string,
        requestBody: {
            object: 'whatsapp_business_account';
            entry: Array<Record<string, any>>;
        },
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/whatsapp/webhook',
            headers: {
                'X-Hub-Signature-256': xHubSignature256,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                400: `Malformed envelope`,
                401: `Invalid signature`,
                409: `Concurrent delivery; safe to retry`,
                413: `Payload too large`,
                503: `App secret not configured`,
            },
        });
    }
    /**
     * @returns ManagedUserResponse Success
     * @throws ApiError
     */
    public static usersList(): CancelablePromise<Array<ManagedUserResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/users',
        });
    }
    /**
     * @param requestBody
     * @returns ManagedUserResponse Success
     * @throws ApiError
     */
    public static usersCreate(
        requestBody: CreateManagedUserRequest,
    ): CancelablePromise<ManagedUserResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/users',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @returns AccessProfileResponse Success
     * @throws ApiError
     */
    public static usersAccessProfiles(): CancelablePromise<Array<AccessProfileResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/users/access-profiles',
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns ManagedUserResponse Success
     * @throws ApiError
     */
    public static usersUpdate(
        id: string,
        requestBody: UpdateManagedUserRequest,
    ): CancelablePromise<ManagedUserResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/users/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
        });
    }
    /**
     * @param kind
     * @param search
     * @returns ClinicalCatalogResponse OK
     * @throws ApiError
     */
    public static clinicalCatalogList(
        kind?: string,
        search?: string,
    ): CancelablePromise<Array<ClinicalCatalogResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/clinical-catalog',
            query: {
                'kind': kind,
                'search': search,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param requestBody
     * @returns ClinicalCatalogResponse OK
     * @throws ApiError
     */
    public static clinicalCatalogCreate(
        requestBody?: SaveClinicalCatalogRequest,
    ): CancelablePromise<ClinicalCatalogResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/clinical-catalog',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param id
     * @param requestBody
     * @returns ClinicalCatalogResponse OK
     * @throws ApiError
     */
    public static clinicalCatalogUpdate(
        id: string,
        requestBody?: SaveClinicalCatalogRequest,
    ): CancelablePromise<ClinicalCatalogResponse> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/clinical-catalog/{id}',
            path: {
                'id': id,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param id
     * @param revision
     * @returns any OK
     * @throws ApiError
     */
    public static clinicalCatalogDelete(
        id: string,
        revision?: string,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/clinical-catalog/{id}',
            path: {
                'id': id,
            },
            query: {
                'revision': revision,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @returns ClinicalEntryResponse OK
     * @throws ApiError
     */
    public static clinicalEntriesList(
        appointmentId: string,
    ): CancelablePromise<Array<ClinicalEntryResponse>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/appointments/{appointmentId}/clinical-entries',
            path: {
                'appointmentId': appointmentId,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param appointmentId
     * @param requestBody
     * @returns ClinicalEntryResponse OK
     * @throws ApiError
     */
    public static clinicalEntriesCreate(
        appointmentId: string,
        requestBody?: CreateClinicalEntryRequest,
    ): CancelablePromise<ClinicalEntryResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/appointments/{appointmentId}/clinical-entries',
            path: {
                'appointmentId': appointmentId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @param patientId
     * @param page
     * @param pageSize
     * @param kind
     * @returns ClinicalEntryResponsePagedResult OK
     * @throws ApiError
     */
    public static clinicalEntriesHistory(
        patientId: string,
        page: number = 1,
        pageSize: number = 50,
        kind?: string,
    ): CancelablePromise<ClinicalEntryResponsePagedResult> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/patients/{patientId}/clinical-entries',
            path: {
                'patientId': patientId,
            },
            query: {
                'page': page,
                'pageSize': pageSize,
                'kind': kind,
            },
            errors: {
                403: `Authenticated user lacks clinical access or linked doctor; session remains valid.`,
            },
        });
    }
    /**
     * @returns CommissionSettings OK
     * @throws ApiError
     */
    public static commissionSettingsGet(): CancelablePromise<CommissionSettings> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/financial/commission-settings',
        });
    }
    /**
     * @param requestBody
     * @returns CommissionSettings OK
     * @throws ApiError
     */
    public static commissionSettingsUpdate(
        requestBody: CommissionSettings,
    ): CancelablePromise<CommissionSettings> {
        return __request(OpenAPI, {
            method: 'PUT',
            url: '/financial/commission-settings',
            body: requestBody,
            mediaType: 'application/json',
        });
    }
}
