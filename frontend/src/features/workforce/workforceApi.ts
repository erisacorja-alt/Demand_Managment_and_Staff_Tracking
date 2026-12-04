import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosClient from '@api/axiosClient';
import type { PagedResponse } from '@features/employee/employeeApi';
import type {
  Client,
  ClientRequest,
  HorizontalNode,
  Project,
  ProjectManager,
  ProjectRequest,
  VerticalTaxonomy
} from '../../types/workforce.types';
import type { ProjectStatus } from '../../types/workforce.types';

export interface ProjectFilters {
  search?: string;
  status?: ProjectStatus;
  clientId?: string;
  horizontalNodeId?: string;
  projectManagerId?: string;
  page?: number;
  size?: number;
}

const buildParams = (filters?: ProjectFilters): Record<string, string | number> =>
  Object.entries(filters ?? {}).reduce<Record<string, string | number>>((params, [key, value]) => {
    if (value === undefined || value === null || value === '') {
      return params;
    }
    params[key] = value as string | number;
    return params;
  }, {});

export const useVerticalTaxonomy = () =>
  useQuery({
    queryKey: ['vertical-taxonomy'],
    queryFn: async (): Promise<VerticalTaxonomy[]> => {
      const response = await axiosClient.get<VerticalTaxonomy[]>('/api/vertical-taxonomy');
      return response.data;
    }
  });

export const useHorizontalNodes = () =>
  useQuery({
    queryKey: ['horizontal-nodes'],
    queryFn: async (): Promise<HorizontalNode[]> => {
      const response = await axiosClient.get<HorizontalNode[]>('/api/horizontal-nodes');
      return response.data;
    }
  });

export const useProjectManagers = () =>
  useQuery({
    queryKey: ['project-managers'],
    queryFn: async (): Promise<ProjectManager[]> => {
      const response = await axiosClient.get<ProjectManager[]>('/api/project-managers');
      return response.data;
    }
  });

export const useClients = (page = 0, size = 100) =>
  useQuery({
    queryKey: ['clients', page, size],
    queryFn: async (): Promise<PagedResponse<Client>> => {
      const response = await axiosClient.get<PagedResponse<Client>>('/api/clients', {
        params: { page, size }
      });
      return response.data;
    }
  });

export const useCreateClient = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ClientRequest): Promise<Client> => {
      const response = await axiosClient.post<Client>('/api/clients', payload);
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    }
  });
};

export const useProjects = (filters?: ProjectFilters) =>
  useQuery({
    queryKey: ['projects', filters],
    queryFn: async (): Promise<PagedResponse<Project>> => {
      const response = await axiosClient.get<PagedResponse<Project>>('/api/projects', {
        params: buildParams(filters)
      });
      return response.data;
    }
  });

export const useProject = (id?: string) =>
  useQuery({
    queryKey: ['project', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Project> => {
      const response = await axiosClient.get<Project>(`/api/projects/${id}`);
      return response.data;
    }
  });

export const useCreateProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ProjectRequest): Promise<Project> => {
      const response = await axiosClient.post<Project>('/api/projects', payload);
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });
};

export const useUpdateProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: ProjectRequest }): Promise<Project> => {
      const response = await axiosClient.put<Project>(`/api/projects/${id}`, payload);
      return response.data;
    },
    onSuccess: async (project) => {
      queryClient.setQueryData(['project', project.id], project);
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });
};

export const buildHorizontalNodeLabel = (node: HorizontalNode, nodes: HorizontalNode[]): string => {
  const names: string[] = [node.name];
  let parentId = node.parentId;
  while (parentId) {
    const parent = nodes.find((item) => item.id === parentId);
    if (!parent) break;
    names.unshift(parent.name);
    parentId = parent.parentId;
  }
  return names.join(' / ');
};

export const getLeafHorizontalNodes = (nodes: HorizontalNode[]): HorizontalNode[] =>
  nodes.filter((node) => !nodes.some((child) => child.parentId === node.id));
