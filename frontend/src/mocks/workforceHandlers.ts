import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '../api/apiBaseUrl';

const emptyPage = {
  content: [],
  totalElements: 0,
  totalPages: 0,
  size: 20,
  number: 0,
  first: true,
  last: true
};

export const workforceHandlers = [
  http.get(`${API_BASE_URL}/api/workforce/summary`, () =>
    HttpResponse.json({ benchNowCount: 2, benchWithin15Count: 1, benchWithin30Count: 3 })
  ),

  http.get(`${API_BASE_URL}/api/workforce/bench`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/workforce/availability`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/projects`, () => HttpResponse.json(emptyPage)),

  http.get(`${API_BASE_URL}/api/projects/:id`, ({ params }) =>
    HttpResponse.json({
      id: params.id,
      name: 'Automation Project',
      code: 'AUTO-001',
      status: 'ACTIVE',
      clientId: 'client-1',
      clientName: 'Automation Client'
    })
  ),

  http.get(`${API_BASE_URL}/api/projects/:id/allocations`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/clients`, () => HttpResponse.json(emptyPage)),

  http.get(`${API_BASE_URL}/api/horizontal-nodes`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/project-managers`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/vertical-taxonomy`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/workflows`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/allocations`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/notifications`, () => HttpResponse.json([])),

  http.get(`${API_BASE_URL}/api/notifications/unread-count`, () => HttpResponse.json({ count: 0 }))
];
