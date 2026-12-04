import { useQuery } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';
import type {
  AvailabilityEntry,
  BenchEntry,
  BenchHorizon,
  WorkforceSummary
} from '../../types/workforce-availability.types';

export interface AvailabilityFilters {
  date?: string;
  orgUnit?: string;
  minAvailablePct?: number;
}

export const useAvailability = (filters?: AvailabilityFilters) =>
  useQuery({
    queryKey: ['workforce-availability', filters],
    queryFn: async (): Promise<AvailabilityEntry[]> => {
      const response = await axiosClient.get<AvailabilityEntry[]>('/api/workforce/availability', {
        params: filters
      });
      return response.data;
    }
  });

export const useBench = (horizon: BenchHorizon) =>
  useQuery({
    queryKey: ['workforce-bench', horizon],
    queryFn: async (): Promise<BenchEntry[]> => {
      const response = await axiosClient.get<BenchEntry[]>('/api/workforce/bench', {
        params: { horizon }
      });
      return response.data;
    }
  });

export const useWorkforceSummary = () =>
  useQuery({
    queryKey: ['workforce-summary'],
    queryFn: async (): Promise<WorkforceSummary> => {
      const response = await axiosClient.get<WorkforceSummary>('/api/workforce/summary');
      return response.data;
    }
  });
