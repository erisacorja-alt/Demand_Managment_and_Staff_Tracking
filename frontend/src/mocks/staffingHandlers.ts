import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '../api/apiBaseUrl';
import { StaffingCandidateOutcome, StaffingFillState, StaffingRequestStatus, StaffingSeniorityMatch } from '../types/enums';
import type {
  AddCandidateInput,
  CandidateMatch,
  CandidateOutcomeInput,
  StaffingCandidate,
  StaffingHistoryEntry,
  StaffingRequest,
  StaffingRequestInput
} from '../types/staffing.types';

const BASE = `${API_BASE_URL}/api/staffing-requests`;
const NOW = '2026-12-03T09:00:00.000Z';

export const buildMockRequest = (overrides: Partial<StaffingRequest> = {}): StaffingRequest => ({
  id: 'req-1',
  projectId: 'proj-1',
  projectName: 'Automation Project',
  projectCode: 'AUTO-001',
  requestedRole: 'Backend Developer',
  numberOfResources: 2,
  allocationPct: 100,
  seniorityNeeded: 'Senior',
  rangeCode: null,
  startDate: '2026-12-15',
  endDate: null,
  status: StaffingRequestStatus.OPEN,
  notes: null,
  filledAt: null,
  cancelReason: null,
  cancelledAt: null,
  acceptedCount: 0,
  remainingCount: 2,
  fillState: StaffingFillState.NOT_STARTED,
  candidateCount: 0,
  skills: [
    { id: 'rs-1', skillId: 'skill-java', skillName: 'Java', requiredLevel: 3, mandatory: true, weight: 2 },
    { id: 'rs-2', skillId: 'skill-sql', skillName: 'SQL', requiredLevel: 2, mandatory: false, weight: 1 }
  ],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

export const buildMockMatch = (overrides: Partial<CandidateMatch> = {}): CandidateMatch => ({
  employeeId: 'emp-1',
  employeeNumber: 'EMP001',
  employeeName: 'Ada Lovelace',
  jobTitle: 'Senior Developer',
  organizationUnit: 'Engineering',
  matchPercentage: 100,
  recommended: true,
  missingMandatory: false,
  matchedSkills: [
    { skillId: 'skill-java', skillName: 'Java', requiredLevel: 3, mandatory: true, validatedLevel: 4 },
    { skillId: 'skill-sql', skillName: 'SQL', requiredLevel: 2, mandatory: false, validatedLevel: 3 }
  ],
  missingSkills: [],
  belowLevelSkills: [],
  availabilityPct: 100,
  availabilityAtStartPct: 100,
  fitsRequestedAllocation: true,
  seniorityMatch: StaffingSeniorityMatch.EXACT,
  currentSeniority: 'Senior',
  alreadyShortlisted: false,
  ...overrides
});

export const buildMockCandidate = (overrides: Partial<StaffingCandidate> = {}): StaffingCandidate => ({
  id: 'cand-1',
  requestId: 'req-1',
  employeeId: 'emp-1',
  employeeNumber: 'EMP001',
  employeeName: 'Ada Lovelace',
  outcome: StaffingCandidateOutcome.PENDING,
  matchPercentage: 100,
  recommended: true,
  availabilityPct: 100,
  matchedSkills: [],
  missingSkills: [],
  belowLevelSkills: [],
  missingMandatory: false,
  exceptionNote: null,
  outcomeNote: null,
  outcomeChangedAt: null,
  allocationId: null,
  projectId: 'proj-1',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

const initialMatches = (): CandidateMatch[] => [
  buildMockMatch(),
  buildMockMatch({
    employeeId: 'emp-2',
    employeeNumber: 'EMP002',
    employeeName: 'Grace Hopper',
    matchPercentage: 33.33,
    recommended: false,
    missingMandatory: true,
    matchedSkills: [{ skillId: 'skill-sql', skillName: 'SQL', requiredLevel: 2, mandatory: false, validatedLevel: 3 }],
    missingSkills: [{ skillId: 'skill-java', skillName: 'Java', requiredLevel: 3, mandatory: true, validatedLevel: null }],
    availabilityPct: 40,
    availabilityAtStartPct: 60,
    fitsRequestedAllocation: false,
    seniorityMatch: StaffingSeniorityMatch.DIFFERENT,
    currentSeniority: 'Junior'
  })
];

let requests: StaffingRequest[] = [];
let candidates: StaffingCandidate[] = [];
let matches: CandidateMatch[] = [];
let history: StaffingHistoryEntry[] = [];
let sequence = 1;

export const resetStaffingMockData = (): void => {
  requests = [
    buildMockRequest(),
    buildMockRequest({
      id: 'req-2',
      requestedRole: 'Frontend Developer',
      status: StaffingRequestStatus.IN_PROGRESS,
      acceptedCount: 1,
      remainingCount: 1,
      fillState: StaffingFillState.PARTIAL,
      candidateCount: 1
    })
  ];
  candidates = [buildMockCandidate({ id: 'cand-2', requestId: 'req-2' })];
  matches = initialMatches();
  history = [];
  sequence = 1;
};

resetStaffingMockData();

const pageOf = <T,>(items: T[], url: URL) => {
  const page = Number(url.searchParams.get('page') ?? '0') || 0;
  const size = Number(url.searchParams.get('size') ?? '20') || 20;
  return {
    content: items.slice(page * size, page * size + size),
    page: { size, number: page, totalElements: items.length, totalPages: Math.ceil(items.length / size) }
  };
};

const findRequest = (id: string | readonly string[] | undefined): StaffingRequest | undefined =>
  requests.find((item) => item.id === id);

const replaceRequest = (updated: StaffingRequest): StaffingRequest => {
  requests = requests.map((item) => (item.id === updated.id ? updated : item));
  return updated;
};

const notFound = () =>
  HttpResponse.json({ status: 404, error: 'Not Found', message: 'Staffing request not found' }, { status: 404 });

const conflict = (message: string) =>
  HttpResponse.json({ status: 409, error: 'Conflict', message }, { status: 409 });

export const staffingHandlers = [
  http.get(`${BASE}/summary`, () =>
    HttpResponse.json({
      openCount: requests.filter((item) => item.status === StaffingRequestStatus.OPEN).length,
      inProgressCount: requests.filter((item) => item.status === StaffingRequestStatus.IN_PROGRESS).length,
      partiallyFilledCount: requests.filter((item) => item.fillState === StaffingFillState.PARTIAL).length,
      filledCount: requests.filter((item) => item.status === StaffingRequestStatus.FILLED).length,
      cancelledCount: requests.filter((item) => item.status === StaffingRequestStatus.CANCELLED).length,
      openHeadcountGap: 3,
      startingSoonUnstaffedCount: 1
    })
  ),

  http.get(BASE, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const fillState = url.searchParams.get('fillState');
    const projectId = url.searchParams.get('projectId');
    const search = url.searchParams.get('search')?.toLowerCase();
    const filtered = requests.filter(
      (item) =>
        (!status || item.status === status) &&
        (!fillState || item.fillState === fillState) &&
        (!projectId || item.projectId === projectId) &&
        (!search || `${item.requestedRole} ${item.projectName} ${item.projectCode}`.toLowerCase().includes(search))
    );
    return HttpResponse.json(pageOf(filtered, url));
  }),

  http.post(BASE, async ({ request }) => {
    const payload = (await request.json()) as StaffingRequestInput;
    sequence += 1;
    const created = buildMockRequest({
      id: `req-new-${sequence}`,
      projectId: payload.projectId,
      requestedRole: payload.requestedRole,
      numberOfResources: payload.numberOfResources,
      remainingCount: payload.numberOfResources,
      allocationPct: payload.allocationPct,
      seniorityNeeded: payload.seniorityNeeded ?? null,
      rangeCode: payload.rangeCode ?? null,
      startDate: payload.startDate,
      endDate: payload.endDate ?? null,
      notes: payload.notes ?? null,
      skills: payload.skills.map((skill, index) => ({
        id: `rs-new-${index}`,
        skillId: skill.skillId,
        skillName: skill.skillId,
        requiredLevel: skill.requiredLevel,
        mandatory: skill.mandatory,
        weight: skill.mandatory ? 2 : 1
      }))
    });
    requests = [created, ...requests];
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get(`${BASE}/:id`, ({ params }) => {
    const found = findRequest(params.id);
    return found ? HttpResponse.json(found) : notFound();
  }),

  http.put(`${BASE}/:id`, async ({ params, request }) => {
    const found = findRequest(params.id);
    if (!found) {
      return notFound();
    }
    if (found.status !== StaffingRequestStatus.OPEN) {
      return conflict('Only OPEN requests can be edited');
    }
    const payload = (await request.json()) as StaffingRequestInput;
    return HttpResponse.json(
      replaceRequest({
        ...found,
        requestedRole: payload.requestedRole,
        numberOfResources: payload.numberOfResources,
        remainingCount: payload.numberOfResources - found.acceptedCount,
        allocationPct: payload.allocationPct,
        startDate: payload.startDate,
        endDate: payload.endDate ?? null
      })
    );
  }),

  http.post(`${BASE}/:id/cancel`, async ({ params, request }) => {
    const found = findRequest(params.id);
    if (!found) {
      return notFound();
    }
    if (found.status === StaffingRequestStatus.FILLED || found.status === StaffingRequestStatus.CANCELLED) {
      return conflict('Request is already closed');
    }
    const payload = (await request.json()) as { reason: string };
    return HttpResponse.json(
      replaceRequest({ ...found, status: StaffingRequestStatus.CANCELLED, cancelReason: payload.reason, cancelledAt: NOW })
    );
  }),

  http.get(`${BASE}/:id/matches`, ({ params, request }) => {
    if (!findRequest(params.id)) {
      return notFound();
    }
    const url = new URL(request.url);
    const minMatchPct = Number(url.searchParams.get('minMatchPct') ?? '0') || 0;
    const onlyFits = url.searchParams.get('onlyFitsAllocation') === 'true';
    const search = url.searchParams.get('search')?.toLowerCase();
    const shortlistedIds = candidates.filter((item) => item.requestId === params.id).map((item) => item.employeeId);
    const filtered = matches
      .map((item) => ({ ...item, alreadyShortlisted: item.alreadyShortlisted || shortlistedIds.includes(item.employeeId) }))
      .filter(
        (item) =>
          item.matchPercentage >= minMatchPct &&
          (!onlyFits || item.fitsRequestedAllocation) &&
          (!search || `${item.employeeName} ${item.employeeNumber}`.toLowerCase().includes(search))
      );
    return HttpResponse.json(pageOf(filtered, url));
  }),

  http.get(`${BASE}/:id/candidates`, ({ params }) => {
    if (!findRequest(params.id)) {
      return notFound();
    }
    return HttpResponse.json(candidates.filter((item) => item.requestId === params.id));
  }),

  http.post(`${BASE}/:id/candidates`, async ({ params, request }) => {
    const found = findRequest(params.id);
    if (!found) {
      return notFound();
    }
    const payload = (await request.json()) as AddCandidateInput;
    const match = matches.find((item) => item.employeeId === payload.employeeId);
    if (!match) {
      return notFound();
    }
    if (!match.recommended && !payload.exceptionNote) {
      return HttpResponse.json(
        {
          status: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          fieldErrors: [{ field: 'exceptionNote', message: 'Exception note is required' }]
        },
        { status: 400 }
      );
    }
    sequence += 1;
    const created = buildMockCandidate({
      id: `cand-new-${sequence}`,
      requestId: found.id,
      employeeId: match.employeeId,
      employeeNumber: match.employeeNumber,
      employeeName: match.employeeName,
      matchPercentage: match.matchPercentage,
      recommended: match.recommended,
      missingMandatory: match.missingMandatory,
      exceptionNote: payload.exceptionNote ?? null
    });
    candidates = [...candidates, created];
    replaceRequest({
      ...found,
      status: found.status === StaffingRequestStatus.OPEN ? StaffingRequestStatus.IN_PROGRESS : found.status,
      candidateCount: found.candidateCount + 1
    });
    return HttpResponse.json(created, { status: 201 });
  }),

  http.put(`${BASE}/:id/candidates/:candidateId/outcome`, async ({ params, request }) => {
    const candidate = candidates.find((item) => item.id === params.candidateId && item.requestId === params.id);
    if (!candidate) {
      return notFound();
    }
    const payload = (await request.json()) as CandidateOutcomeInput;
    const updated = { ...candidate, outcome: payload.outcome, outcomeNote: payload.note ?? null };
    candidates = candidates.map((item) => (item.id === candidate.id ? updated : item));
    history = [
      ...history,
      {
        id: `hist-${history.length + 1}`,
        candidateId: candidate.id,
        employeeName: candidate.employeeName,
        previousOutcome: candidate.outcome,
        newOutcome: payload.outcome,
        note: payload.note ?? null,
        changedByName: 'Automation User',
        changedAt: NOW
      }
    ];
    return HttpResponse.json(updated);
  }),

  http.post(`${BASE}/:id/candidates/:candidateId/accept`, ({ params }) => {
    const found = findRequest(params.id);
    const candidate = candidates.find((item) => item.id === params.candidateId && item.requestId === params.id);
    if (!found || !candidate) {
      return notFound();
    }
    const accepted = found.acceptedCount + 1;
    const filled = accepted >= found.numberOfResources;
    const updatedRequest = replaceRequest({
      ...found,
      acceptedCount: accepted,
      remainingCount: found.numberOfResources - accepted,
      status: filled ? StaffingRequestStatus.FILLED : StaffingRequestStatus.IN_PROGRESS,
      fillState: filled ? StaffingFillState.COMPLETE : StaffingFillState.PARTIAL,
      filledAt: filled ? NOW : null
    });
    const updatedCandidate = { ...candidate, outcome: StaffingCandidateOutcome.ACCEPTED, allocationId: 'alloc-1' };
    candidates = candidates.map((item) => (item.id === candidate.id ? updatedCandidate : item));
    return HttpResponse.json(
      { candidate: updatedCandidate, request: updatedRequest, allocationId: 'alloc-1' },
      { status: 201 }
    );
  }),

  http.get(`${BASE}/:id/history`, ({ params }) => {
    if (!findRequest(params.id)) {
      return notFound();
    }
    return HttpResponse.json(history);
  })
];
