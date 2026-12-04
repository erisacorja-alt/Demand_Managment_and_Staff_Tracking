import { useMutation } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';

const downloadBlob = async (endpoint: string, filename: string): Promise<void> => {
  const response = await axiosClient.get<Blob>(endpoint, { responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const useExportSkillMatrix = () =>
  useMutation({
    mutationFn: () => downloadBlob('/api/export/skill-matrix.xlsx', 'skill-matrix.xlsx')
  });

export const useExportEmployees = () =>
  useMutation({
    mutationFn: () => downloadBlob('/api/export/employees.xlsx', 'employees.xlsx')
  });

export const useExportValidationStatus = () =>
  useMutation({
    mutationFn: () => downloadBlob('/api/export/validation-status.xlsx', 'validation-status.xlsx')
  });
