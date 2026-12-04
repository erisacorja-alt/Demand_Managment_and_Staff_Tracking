import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';
import type {
  AcceptCandidateInput,
  AcceptCandidateResponse,
  AddCandidateInput,
  CandidateMatch,
  CandidateMatchFilters,
  CandidateOutcomeInput,
  StaffingCancelInput,
  StaffingCandidate,
  StaffingHistoryEntry,
  StaffingPagedResponse,
  StaffingRequest,
  StaffingRequestFilters,
  StaffingRequestInput,
  StaffingSummary
} from '../../types/staffing.types';

const BASE = '/api/staffing-requests';

const buildParams = (filters?: object): Record<string, string | number | boolean> =>
  Object.entries(filters ?? {}).reduce<Record<string, string | number | boolean>>((params, [key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) {
      return params;
    }
    params[key] = value as string | number | boolean;
    return params;
  }, {});

export interface PageMeta {
  total: number;
  size: number;
  number: number;
  totalPages: number;
}

export const readPageMeta = <T>(page: StaffingPagedResponse<T> | undefined, fallbackSize = 20): PageMeta => ({
  total: page?.page?.totalElements ?? page?.totalElements ?? 0,
  size: page?.page?.size ?? page?.size ?? fallbackSize,
  number: page?.page?.number ?? page?.number ?? 0,
  totalPages: page?.page?.totalPages ?? page?.totalPages ?? 0
});

export const useStaffingRequests = (filters?: StaffingRequestFilters) =>
  useQuery({
    queryKey: ['staffing-requests', filters],
    queryFn: async (): Promise<StaffingPagedResponse<StaffingRequest>> => {
      const response = await axiosClient.get<StaffingPagedResponse<StaffingRequest>>(BASE, {
        params: buildParams(filters)
      });
      return response.data;
    }
  });

export const useStaffingRequest = (id?: string) =>
  useQuery({
    queryKey: ['staffing-request', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<StaffingRequest> => {
      const response = await axiosClient.get<StaffingRequest>(`${BASE}/${id}`);
      return response.data;
    }
  });

export const useStaffingSummary = () =>
  useQuery({
    queryKey: ['staffing-summary'],
    queryFn: async (): Promise<StaffingSummary> => {
      const response = await axiosClient.get<StaffingSummary>(`${BASE}/summary`);
      return response.data;
    }
  });

export const useStaffingMatches = (id?: string, filters?: CandidateMatchFilters) =>
  useQuery({
    queryKey: ['staffing-matches', id, filters],
    enabled: Boolean(id),
    queryFn: async (): Promise<StaffingPagedResponse<CandidateMatch>> => {
      const response = await axiosClient.get<StaffingPagedResponse<CandidateMatch>>(`${BASE}/${id}/matches`, {
        params: buildParams(filters)
      });
      return response.data;
    }
  });

export const useStaffingCandidates = (id?: string) =>
  useQuery({
    queryKey: ['staffing-candidates', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<StaffingCandidate[]> => {
      const response = await axiosClient.get<StaffingCandidate[]>(`${BASE}/${id}/candidates`);
      return response.data;
    }
  });

export const useStaffingHistory = (id?: string, enabled = true) =>
  useQuery({
    queryKey: ['staffing-history', id],
    enabled: Boolean(id) && enabled,
    queryFn: async (): Promise<StaffingHistoryEntry[]> => {
      const response = await axiosClient.get<StaffingHistoryEntry[]>(`${BASE}/${id}/history`);
      return response.data;
    }
  });

const invalidateRequestScope = async (queryClient: QueryClient, requestId: string): Promise<void> => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['staffing-requests'] }),
    queryClient.invalidateQueries({ queryKey: ['staffing-request', requestId] }),
    queryClient.invalidateQueries({ queryKey: ['staffing-candidates', requestId] }),
    queryClient.invalidateQueries({ queryKey: ['staffing-matches', requestId] }),
    queryClient.invalidateQueries({ queryKey: ['staffing-history', requestId] }),
    queryClient.invalidateQueries({ queryKey: ['staffing-summary'] })
  ]);
};

export const useCreateStaffingRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: StaffingRequestInput): Promise<StaffingRequest> => {
      const response = await axiosClient.post<StaffingRequest>(BASE, payload);
      return response.data;
    },
    onSuccess: async (request) => {
      queryClient.setQueryData(['staffing-request', request.id], request);
      await queryClient.invalidateQueries({ queryKey: ['staffing-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['staffing-summary'] });
    }
  });
};

export const useUpdateStaffingRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: StaffingRequestInput }): Promise<StaffingRequest> => {
      const response = await axiosClient.put<StaffingRequest>(`${BASE}/${id}`, payload);
      return response.data;
    },
    onSuccess: async (request) => {
      queryClient.setQueryData(['staffing-request', request.id], request);
      await invalidateRequestScope(queryClient, request.id);
    }
  });
};

export const useCancelStaffingRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: StaffingCancelInput }): Promise<StaffingRequest> => {
      const response = await axiosClient.post<StaffingRequest>(`${BASE}/${id}/cancel`, payload);
      return response.data;
    },
    onSuccess: async (request) => {
      queryClient.setQueryData(['staffing-request', request.id], request);
      await invalidateRequestScope(queryClient, request.id);
    }
  });
};

export const useAddStaffingCandidate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, payload }: { requestId: string; payload: AddCandidateInput }): Promise<StaffingCandidate> => {
      const response = await axiosClient.post<StaffingCandidate>(`${BASE}/${requestId}/candidates`, payload);
      return response.data;
    },
    onSuccess: async (_candidate, variables) => {
      await invalidateRequestScope(queryClient, variables.requestId);
    }
  });
};

export const useSetCandidateOutcome = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      requestId,
      candidateId,
      payload
    }: {
      requestId: string;
      candidateId: string;
      payload: CandidateOutcomeInput;
    }): Promise<StaffingCandidate> => {
      const response = await axiosClient.put<StaffingCandidate>(
        `${BASE}/${requestId}/candidates/${candidateId}/outcome`,
        payload
      );
      return response.data;
    },
    onSuccess: async (_candidate, variables) => {
      await invalidateRequestScope(queryClient, variables.requestId);
    }
  });
};

export const useAcceptStaffingCandidate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      requestId,
      candidateId,
      payload
    }: {
      requestId: string;
      candidateId: string;
      payload: AcceptCandidateInput;
    }): Promise<AcceptCandidateResponse> => {
      const response = await axiosClient.post<AcceptCandidateResponse>(
        `${BASE}/${requestId}/candidates/${candidateId}/accept`,
        payload
      );
      return response.data;
    },
    onSuccess: async (result, variables) => {
      queryClient.setQueryData(['staffing-request', result.request.id], result.request);
      await invalidateRequestScope(queryClient, variables.requestId);
      await queryClient.invalidateQueries({ queryKey: ['project-allocations', result.candidate.projectId] });
      await queryClient.invalidateQueries({ queryKey: ['employee-allocations', result.candidate.employeeId] });
      await queryClient.invalidateQueries({ queryKey: ['employee-allocation-history', result.candidate.employeeId] });
    }
  });
};
