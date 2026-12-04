import { render, screen } from '@testing-library/react';
import { StatusChip } from './index';

describe('StatusChip staffing statuses', () => {
  it.each([
    ['OPEN', 'Open', 'MuiChip-colorInfo'],
    ['IN_PROGRESS', 'In Progress', 'MuiChip-colorPrimary'],
    ['FILLED', 'Filled', 'MuiChip-colorSuccess'],
    ['PENDING', 'Pending', 'MuiChip-colorDefault'],
    ['NEEDS_FOLLOW_UP', 'Needs Follow Up', 'MuiChip-colorWarning'],
    ['ACCEPTED', 'Accepted', 'MuiChip-colorSuccess'],
    ['REJECTED', 'Rejected', 'MuiChip-colorError'],
    ['CANCELLED', 'Cancelled', 'MuiChip-colorDefault']
  ])('maps %s to the expected colour', (status, label, colourClass) => {
    render(<StatusChip status={status} />);
    expect(screen.getByText(label).closest('.MuiChip-root')).toHaveClass(colourClass);
  });
});
