package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.enums.UserRole;
import it.eng.wsm.skillmatrix.exception.AccessDeniedException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Module 03 is restricted to ADMIN and PMO for every action, including reads. */
@Component
@RequiredArgsConstructor
public class StaffingSecuritySupport {

    private final WorkforceSecuritySupport workforceSecuritySupport;

    public User requireStaffingUser() {
        User user = workforceSecuritySupport.resolveCurrentUser();
        assertCanManageStaffing(user);
        return user;
    }

    public void assertCanManageStaffing(User user) {
        if (user.getRole() != UserRole.ADMIN && user.getRole() != UserRole.PMO) {
            throw new AccessDeniedException("You do not have permission to manage staffing requests");
        }
    }
}
