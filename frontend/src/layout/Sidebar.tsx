import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import MilitaryTechOutlinedIcon from '@mui/icons-material/MilitaryTechOutlined';
import PublishOutlinedIcon from '@mui/icons-material/PublishOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import EventSeatOutlinedIcon from '@mui/icons-material/EventSeatOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Toolbar } from '@mui/material';
import { NavLink } from 'react-router-dom';
import type { ReactElement } from 'react';
import { UserRole } from '../types/enums';
import useAuthStore from '@store/authStore';
import logo from '../assets/logo/logo.webp';
import background from '../assets/images/background.webp';

export const drawerWidth = 240;

interface NavigationItem {
  label: string;
  path: string;
  icon: ReactElement;
  visibleFor: (role: UserRole) => boolean;
}

const navigationItems: NavigationItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: <DashboardOutlinedIcon />,
    visibleFor: () => true
  },
  {
    label: 'My Skills',
    path: '/my-skills',
    icon: <TuneOutlinedIcon />,
    visibleFor: () => true
  },
  {
    label: 'My Assignments',
    path: '/my-assignments',
    icon: <AssignmentOutlinedIcon />,
    visibleFor: (role) => role === UserRole.EMPLOYEE
  },
  {
    label: 'My Team',
    path: '/my-team',
    icon: <GroupsOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.LINE_MANAGER
  },
  {
    label: 'Employees',
    path: '/employees',
    icon: <GroupsOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.HR
  },
  {
    label: 'Skills',
    path: '/skills',
    icon: <Inventory2OutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN
  },
  {
    label: 'Skill Categories',
    path: '/skill-categories',
    icon: <ListAltOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN
  },
  {
    label: 'Validation Requests',
    path: '/validation-requests',
    icon: <FactCheckOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.LINE_MANAGER
  },
  {
    label: 'Certifications',
    path: '/certifications',
    icon: <MilitaryTechOutlinedIcon />,
    visibleFor: () => true
  },
  {
    label: 'Import',
    path: '/import',
    icon: <PublishOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN
  },
  {
    label: 'Audit Log',
    path: '/audit',
    icon: <SecurityOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.HR
  },
  {
    label: 'Workforce Dashboard',
    path: '/workforce/dashboard',
    icon: <WorkOutlineOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.PMO
  },
  {
    label: 'Projects',
    path: '/workforce/projects',
    icon: <FolderOutlinedIcon />,
    visibleFor: (role) =>
      role === UserRole.ADMIN ||
      role === UserRole.PMO ||
      role === UserRole.HR ||
      role === UserRole.HR_BUSINESS_PARTNER
  },
  {
    label: 'Bench',
    path: '/workforce/bench',
    icon: <EventSeatOutlinedIcon />,
    visibleFor: (role) =>
      role === UserRole.ADMIN ||
      role === UserRole.PMO ||
      role === UserRole.LINE_MANAGER ||
      role === UserRole.HR ||
      role === UserRole.HR_BUSINESS_PARTNER
  },
  {
    label: 'Availability',
    path: '/workforce/availability',
    icon: <SearchOutlinedIcon />,
    visibleFor: (role) =>
      role === UserRole.ADMIN ||
      role === UserRole.PMO ||
      role === UserRole.LINE_MANAGER ||
      role === UserRole.HR ||
      role === UserRole.HR_BUSINESS_PARTNER
  },
  {
    label: 'Workforce Import',
    path: '/workforce/import',
    icon: <UploadFileOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.PMO
  },
  {
    label: 'Staffing',
    path: '/workforce/staffing',
    icon: <PersonSearchOutlinedIcon />,
    visibleFor: (role) => role === UserRole.ADMIN || role === UserRole.PMO
  },
  {
    label: 'Workflows',
    path: '/workforce/workflows',
    icon: <AssignmentOutlinedIcon />,
    visibleFor: (role) =>
      role === UserRole.ADMIN ||
      role === UserRole.PMO ||
      role === UserRole.LINE_MANAGER ||
      role === UserRole.HR_BUSINESS_PARTNER
  }
];

function Sidebar(): JSX.Element {
  const role = useAuthStore((state) => state.user?.role ?? UserRole.EMPLOYEE);
  const items = navigationItems.filter((item) => item.visibleFor(role));

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          backgroundImage: `linear-gradient(rgba(0, 47, 83, 0.72), rgba(0, 47, 83, 0.72)), url(${background})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          color: 'common.white'
        }
      }}
    >
      <Toolbar>
        <Box display="flex" alignItems="center" gap={1} sx={{margin: '10px 0'}}>
          <Box component="img" src={logo} alt="Skill Matrix logo" sx={{ height: 50, width: 'auto', background: '#fff', borderRadius:'5px', padding: '5px' }} />
        </Box>
      </Toolbar>
      <List>
        {items.map((item) => (
          <ListItemButton
            key={item.path}
            component={NavLink}
            to={item.path}
            sx={{
              mx: 1,
              mb: 0.5,
              borderRadius: 1,
              '&.active': {
                bgcolor: 'action.selected'
              }
            }}
          >
            <ListItemIcon sx={{ color: 'common.white' }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} primaryTypographyProps={{ sx: { color: 'common.white' } }} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}

export default Sidebar;
