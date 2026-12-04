import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';
import type {
  ValidationRequest,
  ValidationRequestDetail,
  ApproveItemRequest,
  RejectItemRequest,
  ClarificationItemRequest
} from '../../types/validation.types';
import type { PagedResponse } from '../employee/employeeApi';

export interface ValidationRequestFilters {
  employeeSearch?: string;
  managerId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
}

const buildParams = (filters?: ValidationRequestFilters): Record<string, string | number> =>
  Object.entries(filters ?? {}).reduce<Record<string, string | number>>((params, [key, value]) => {
    if (value === undefined || value === null || value === '') {
      return params;
    }

    params[key] = value as string | number;
    return params;
  }, {});

export const useValidationRequests = (filters?: ValidationRequestFilters) =>
  useQuery({
    queryKey: ['validation-requests', filters],
    queryFn: async (): Promise<PagedResponse<ValidationRequest>> => {
      const response = await axiosClient.get<PagedResponse<ValidationRequest>>('/api/validation-requests', {
        params: buildParams(filters)
      });
      return response.data;
    }
  });

export const useValidationRequest = (id: string) =>
  useQuery({
    queryKey: ['validation-request', id],
    queryFn: async (): Promise<ValidationRequestDetail> => {
      const response = await axiosClient.get<ValidationRequestDetail>(`/api/validation-requests/${id}`);
      return response.data;
    },
    enabled: Boolean(id)
  });

export const useApproveItem = (requestId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ itemId, payload }: { itemId: string; payload: ApproveItemRequest }): Promise<void> => {
      await axiosClient.post(`/api/validation-requests/${requestId}/items/${itemId}/approve`, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['validation-request', requestId] });
      await queryClient.invalidateQueries({ queryKey: ['validation-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};

export const useRejectItem = (requestId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ itemId, payload }: { itemId: string; payload: RejectItemRequest }): Promise<void> => {
      await axiosClient.post(`/api/validation-requests/${requestId}/items/${itemId}/reject`, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['validation-request', requestId] });
      await queryClient.invalidateQueries({ queryKey: ['validation-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};

export const useNeedsClarification = (requestId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ itemId, payload }: { itemId: string; payload: ClarificationItemRequest }): Promise<void> => {
      await axiosClient.post(`/api/validation-requests/${requestId}/items/${itemId}/needs-clarification`, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['validation-request', requestId] });
      await queryClient.invalidateQueries({ queryKey: ['validation-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};
