import { lazy, Suspense } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '@layout/AppLayout';
import ProtectedRoute from './ProtectedRoute';
import { UserRole } from '../types/enums';

const LoginPage = lazy(() => import('@pages/Login'));
const DashboardPage = lazy(() => import('@pages/Dashboard'));
const EmployeesPage = lazy(() => import('@pages/Employees'));
const EmployeeDetailPage = lazy(() => import('@pages/EmployeeDetail'));
const MySkillsPage = lazy(() => import('@pages/MySkills'));
const MyTeamPage = lazy(() => import('@pages/MyTeam/index'));
const SkillCatalogPage = lazy(() => import('@pages/SkillCatalog'));
const SkillCategoriesPage = lazy(() => import('@pages/SkillCategories'));
const ValidationRequestsPage = lazy(() => import('@pages/ValidationRequests'));
const ValidationRequestDetailPage = lazy(() => import('@pages/ValidationRequestDetail'));
const CertificationsPage = lazy(() => import('@pages/Certifications'));
const ImportPage = lazy(() => import('@pages/Import'));
const AuditLogPage = lazy(() => import('@pages/AuditLog'));
const WorkforceDashboardPage = lazy(() => import('@pages/Workforce/Dashboard'));
const WorkforceProjectsPage = lazy(() => import('@pages/Workforce/Projects'));
const WorkforceProjectDetailPage = lazy(() => import('@pages/Workforce/ProjectDetail'));
const WorkforceBenchPage = lazy(() => import('@pages/Workforce/Bench'));
const WorkforceAvailabilityPage = lazy(() => import('@pages/Workforce/Availability'));
const WorkforceImportPage = lazy(() => import('@pages/Workforce/Import'));
const WorkforceWorkflowsPage = lazy(() => import('@pages/Workforce/Workflows'));
const StaffingDashboardPage = lazy(() => import('@pages/Workforce/StaffingDashboard'));
const StaffingRequestListPage = lazy(() => import('@pages/Workforce/Staffing'));
const StaffingRequestFormPage = lazy(() => import('@pages/Workforce/StaffingRequestForm'));
const StaffingRequestDetailPage = lazy(() => import('@pages/Workforce/StaffingRequestDetail'));
const StaffingCandidatesPage = lazy(() => import('@pages/Workforce/StaffingCandidates'));
const MyAssignmentsPage = lazy(() => import('@pages/MyAssignments'));

const suspenseFallback = (
  <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <CircularProgress />
  </Box>
);

function AppRouter(): JSX.Element {
  return (
    <Suspense fallback={suspenseFallback}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/employees/:id" element={<EmployeeDetailPage />} />
            <Route path="/my-skills" element={<MySkillsPage />} />
            <Route path="/my-assignments" element={<MyAssignmentsPage />} />
            <Route path="/certifications" element={<CertificationsPage />} />
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.LINE_MANAGER]} />}>
              <Route path="/my-team" element={<MyTeamPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.HR]} />}>
              <Route path="/employees" element={<EmployeesPage />} />
              <Route path="/audit" element={<AuditLogPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN]} />}>
              <Route path="/skills" element={<SkillCatalogPage />} />
              <Route path="/skill-categories" element={<SkillCategoriesPage />} />
              <Route path="/import" element={<ImportPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.LINE_MANAGER]} />}>
              <Route path="/validation-requests" element={<ValidationRequestsPage />} />
              <Route path="/validation-requests/:id" element={<ValidationRequestDetailPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.PMO]} />}>
              <Route path="/workforce/dashboard" element={<WorkforceDashboardPage />} />
            </Route>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[UserRole.ADMIN, UserRole.PMO, UserRole.HR, UserRole.HR_BUSINESS_PARTNER]}
                />
              }
            >
              <Route path="/workforce/projects" element={<WorkforceProjectsPage />} />
              <Route path="/workforce/projects/:id" element={<WorkforceProjectDetailPage />} />
            </Route>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    UserRole.ADMIN,
                    UserRole.PMO,
                    UserRole.LINE_MANAGER,
                    UserRole.HR,
                    UserRole.HR_BUSINESS_PARTNER
                  ]}
                />
              }
            >
              <Route path="/workforce/bench" element={<WorkforceBenchPage />} />
              <Route path="/workforce/availability" element={<WorkforceAvailabilityPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.PMO]} />}>
              <Route path="/workforce/import" element={<WorkforceImportPage />} />
              <Route path="/workforce/staffing/dashboard" element={<StaffingDashboardPage />} />
              <Route path="/workforce/staffing" element={<StaffingRequestListPage />} />
              <Route path="/workforce/staffing/new" element={<StaffingRequestFormPage />} />
              <Route path="/workforce/staffing/:id" element={<StaffingRequestDetailPage />} />
              <Route path="/workforce/staffing/:id/edit" element={<StaffingRequestFormPage />} />
              <Route path="/workforce/staffing/:id/matches" element={<StaffingCandidatesPage />} />
            </Route>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    UserRole.ADMIN,
                    UserRole.PMO,
                    UserRole.LINE_MANAGER,
                    UserRole.HR_BUSINESS_PARTNER
                  ]}
                />
              }
            >
              <Route path="/workforce/workflows" element={<WorkforceWorkflowsPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}

export default AppRouter;
