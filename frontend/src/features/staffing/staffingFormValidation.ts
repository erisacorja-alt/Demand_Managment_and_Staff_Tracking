import type { StaffingRequestInput, StaffingRequest } from '../../types/staffing.types';
import type { RequestSkillRow } from './RequestSkillsEditor';
import type { ApiFieldError } from './staffingRules';

export interface StaffingFormState {
  projectId: string;
  requestedRole: string;
  numberOfResources: string;
  allocationPct: string;
  seniorityNeeded: string;
  rangeCode: string;
  startDate: string;
  endDate: string;
  notes: string;
  skills: RequestSkillRow[];
}

export type StaffingFormErrors = Partial<Record<keyof StaffingFormState, string>>;

export const EMPTY_STAFFING_FORM: StaffingFormState = {
  projectId: '',
  requestedRole: '',
  numberOfResources: '1',
  allocationPct: '100',
  seniorityNeeded: '',
  rangeCode: '',
  startDate: '',
  endDate: '',
  notes: '',
  skills: []
};

export const formFromRequest = (request: StaffingRequest): StaffingFormState => ({
  projectId: request.projectId,
  requestedRole: request.requestedRole,
  numberOfResources: String(request.numberOfResources),
  allocationPct: String(request.allocationPct),
  seniorityNeeded: request.seniorityNeeded ?? '',
  rangeCode: request.rangeCode ?? '',
  startDate: request.startDate,
  endDate: request.endDate ?? '',
  notes: request.notes ?? '',
  skills: request.skills.map((skill) => ({
    skillId: skill.skillId,
    skillName: skill.skillName,
    requiredLevel: skill.requiredLevel,
    mandatory: skill.mandatory
  }))
});

export const validateStaffingForm = (form: StaffingFormState, minResources = 1): StaffingFormErrors => {
  const errors: StaffingFormErrors = {};

  if (!form.projectId) {
    errors.projectId = 'Project is required.';
  }

  const role = form.requestedRole.trim();
  if (!role) {
    errors.requestedRole = 'Role is required.';
  } else if (role.length > 200) {
    errors.requestedRole = 'Role must be at most 200 characters.';
  }

  const resources = Number(form.numberOfResources);
  if (form.numberOfResources === '' || !Number.isInteger(resources) || resources < 1) {
    errors.numberOfResources = 'Number of resources must be a whole number of at least 1.';
  } else if (resources < minResources) {
    errors.numberOfResources = `Number of resources cannot be lower than the ${minResources} already accepted.`;
  }

  const pct = Number(form.allocationPct);
  if (form.allocationPct === '' || !Number.isInteger(pct) || pct < 1 || pct > 100) {
    errors.allocationPct = 'Allocation % must be a whole number between 1 and 100.';
  }

  if (!form.startDate) {
    errors.startDate = 'Start date is required.';
  }
  if (form.startDate && form.endDate && form.endDate < form.startDate) {
    errors.endDate = 'End date must be on or after the start date.';
  }

  if (form.skills.length === 0) {
    errors.skills = 'At least one required skill is needed.';
  } else if (new Set(form.skills.map((skill) => skill.skillId)).size !== form.skills.length) {
    errors.skills = 'Each skill can only be added once.';
  } else if (form.skills.some((skill) => !Number.isInteger(skill.requiredLevel) || skill.requiredLevel < 1 || skill.requiredLevel > 5)) {
    errors.skills = 'Every skill needs a required level between 1 and 5.';
  }

  return errors;
};

export const buildStaffingPayload = (form: StaffingFormState): StaffingRequestInput => ({
  projectId: form.projectId,
  requestedRole: form.requestedRole.trim(),
  numberOfResources: Number(form.numberOfResources),
  allocationPct: Number(form.allocationPct),
  seniorityNeeded: form.seniorityNeeded.trim() || undefined,
  rangeCode: form.rangeCode.trim() || undefined,
  startDate: form.startDate,
  endDate: form.endDate || undefined,
  notes: form.notes.trim() || undefined,
  skills: form.skills.map((skill) => ({
    skillId: skill.skillId,
    requiredLevel: skill.requiredLevel,
    mandatory: skill.mandatory
  }))
});

const FORM_KEYS = new Set<string>(Object.keys(EMPTY_STAFFING_FORM));

// Maps backend fieldErrors onto form fields; `skills[0].level`-style paths collapse onto the skills editor.
export const mapFieldErrors = (
  fieldErrors: ApiFieldError[]
): { errors: StaffingFormErrors; unmapped: ApiFieldError[] } => {
  const errors: StaffingFormErrors = {};
  const unmapped: ApiFieldError[] = [];

  fieldErrors.forEach((entry) => {
    const key = entry.field.startsWith('skills') ? 'skills' : entry.field;
    if (FORM_KEYS.has(key)) {
      const formKey = key as keyof StaffingFormState;
      errors[formKey] = errors[formKey] ? `${errors[formKey]} ${entry.message}` : entry.message;
    } else {
      unmapped.push(entry);
    }
  });

  return { errors, unmapped };
};
