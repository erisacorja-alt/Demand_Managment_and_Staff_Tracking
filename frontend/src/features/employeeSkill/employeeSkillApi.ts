import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';
import type { EmployeeSkill, EmployeeSkillRequest, SubmitValidationRequest } from '../../types/employeeSkill.types';

export const useMySkills = () =>
  useQuery({
    queryKey: ['my-skills'],
    queryFn: async (): Promise<EmployeeSkill[]> => {
      const response = await axiosClient.get<EmployeeSkill[]>('/api/me/skills');
      return response.data;
    }
  });

export const useAddMySkill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: EmployeeSkillRequest): Promise<EmployeeSkill> => {
      const response = await axiosClient.post<EmployeeSkill>('/api/me/skills', payload);
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};

export const useUpdateMySkill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: EmployeeSkillRequest }): Promise<EmployeeSkill> => {
      const response = await axiosClient.put<EmployeeSkill>(`/api/me/skills/${id}`, payload);
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};

export const useDeleteMySkill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      await axiosClient.delete(`/api/me/skills/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};

export const useEmployeeSkills = (employeeId: string) =>
  useQuery({
    queryKey: ['employee-skills', employeeId],
    queryFn: async (): Promise<EmployeeSkill[]> => {
      const response = await axiosClient.get<EmployeeSkill[]>(`/api/employees/${employeeId}/skills`);
      return response.data;
    },
    enabled: Boolean(employeeId)
  });

export const useSubmitValidation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SubmitValidationRequest): Promise<void> => {
      await axiosClient.post('/api/me/skills/submit-validation', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    }
  });
};
