package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.Skill;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** Verifies the 018 migration objects and that entities map onto them (the context boots with ddl-auto=validate). */
class StaffingMigrationIntegrationTest extends StaffingIntegrationTestBase {

    private static final UUID ADMIN_USER = UUID.fromString("a0000000-0000-0000-0000-000000000001");

    @Test
    void migrationCreatesTablesIndexesAndNamedConstraints() {
        List<String> tables = jdbc.queryForList("""
                select table_name from information_schema.tables
                where table_schema = 'public' and table_name like 'staffing_%'
                """, String.class);
        assertThat(tables).containsExactlyInAnyOrder(
                "staffing_request", "staffing_request_skill", "staffing_candidate", "staffing_candidate_history");

        List<String> constraints = jdbc.queryForList(
                "select conname from pg_constraint where conname like '%staffing%'", String.class);
        assertThat(constraints).contains(
                "chk_staffing_request_dates", "chk_staffing_request_filled", "chk_staffing_request_cancelled",
                "uq_staffing_request_skill_request_skill", "uq_staffing_candidate_request_employee",
                "chk_staffing_candidate_exception_note", "chk_staffing_candidate_accepted");
        assertThat(jdbc.queryForObject(
                "select count(*) from pg_indexes where indexname = 'uq_staffing_candidate_allocation_id'",
                Integer.class)).isEqualTo(1);
    }

    @Test
    void requestConstraints_rejectInvalidRows() {
        LocalDate today = LocalDate.now();
        insertRequest("OPEN", 1, 50, today, null, null, null);

        assertRejected(() -> insertRequest("BOGUS", 1, 50, today, null, null, null));
        assertRejected(() -> insertRequest("OPEN", 0, 50, today, null, null, null));
        assertRejected(() -> insertRequest("OPEN", 1, 0, today, null, null, null));
        assertRejected(() -> insertRequest("OPEN", 1, 101, today, null, null, null));
        assertRejected(() -> insertRequest("OPEN", 1, 50, today, today.minusDays(1), null, null));
        assertRejected(() -> insertRequest("FILLED", 1, 50, today, null, null, null));
        assertRejected(() -> insertRequest("CANCELLED", 1, 50, today, null, null, null));
        assertRejected(() -> insertRequest("CANCELLED", 1, 50, today, null, null, "   "));
        insertRequest("FILLED", 1, 50, today, null, new Timestamp(System.currentTimeMillis()), null);
        insertRequest("CANCELLED", 1, 50, today, null, null, "valid reason");
    }

    @Test
    void skillConstraints_rejectInvalidRows() {
        Skill skill = newSkill("Java");
        UUID requestId = insertRequest("OPEN", 1, 50, LocalDate.now(), null, null, null);

        assertRejected(() -> insertSkill(requestId, skill.getId(), 3, 0));
        assertRejected(() -> insertSkill(requestId, skill.getId(), 3, 11));
        assertRejected(() -> insertSkill(requestId, skill.getId(), 6, 2));
        insertSkill(requestId, skill.getId(), 3, 10);
        assertRejected(() -> insertSkill(requestId, skill.getId(), 2, 1));
    }

    @Test
    void candidateConstraints_rejectInvalidRows() throws Exception {
        UUID requestId = insertRequest("OPEN", 2, 50, LocalDate.now(), null, null, null);
        Employee first = newEmployee("First");
        Employee second = newEmployee("Second");
        Employee third = newEmployee("Third");
        UUID allocationId = support.createAllocation(
                token("admin"), first.getId(), projectId, 10, LocalDate.now(), null, false, null);

        assertRejected(() -> insertCandidate(requestId, first.getId(), "BOGUS", true, null, null, "50"));
        assertRejected(() -> insertCandidate(requestId, first.getId(), "PENDING", true, null, null, "100.01"));
        assertRejected(() -> insertCandidate(requestId, first.getId(), "PENDING", false, null, null, "10"));
        assertRejected(() -> insertCandidate(requestId, first.getId(), "PENDING", false, "   ", null, "10"));
        assertRejected(() -> insertCandidate(requestId, first.getId(), "ACCEPTED", true, null, null, "50"));
        assertRejected(() -> insertCandidate(requestId, first.getId(), "PENDING", true, null, allocationId, "50"));

        insertCandidate(requestId, first.getId(), "ACCEPTED", true, null, allocationId, "50");
        assertRejected(() -> insertCandidate(requestId, first.getId(), "PENDING", true, null, null, "50"));
        assertRejected(() -> insertCandidate(requestId, second.getId(), "ACCEPTED", true, null, allocationId, "50"));
        insertCandidate(requestId, third.getId(), "PENDING", false, "Needed by the customer", null, "10");
    }

    @Test
    void historyConstraints_rejectInvalidOutcomes() {
        UUID requestId = insertRequest("OPEN", 1, 50, LocalDate.now(), null, null, null);
        UUID candidateId = insertCandidate(requestId, newEmployee("Hist").getId(), "PENDING", true, null, null, "50");

        assertRejected(() -> insertHistory(candidateId, null, "BOGUS"));
        assertRejected(() -> insertHistory(candidateId, "BOGUS", "PENDING"));
        insertHistory(candidateId, null, "PENDING");
    }

    private void assertRejected(org.assertj.core.api.ThrowableAssert.ThrowingCallable insert) {
        assertThatThrownBy(insert).isInstanceOf(DataIntegrityViolationException.class);
    }

    private UUID insertRequest(
            String status, int resources, int pct, LocalDate startDate, LocalDate endDate,
            Timestamp filledAt, String cancelReason) {
        return jdbc.queryForObject("""
                insert into staffing_request (project_id, requested_role, number_of_resources, allocation_pct,
                    start_date, end_date, status, filled_at, cancel_reason, created_by, updated_by)
                values (?, 'Role', ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, UUID.class, projectId, resources, pct, startDate, endDate, status, filledAt, cancelReason,
                ADMIN_USER, ADMIN_USER);
    }

    private void insertSkill(UUID requestId, UUID skillId, int level, int weight) {
        jdbc.update("""
                insert into staffing_request_skill (request_id, skill_id, required_level, mandatory, weight)
                values (?, ?, ?, true, ?)
                """, requestId, skillId, level, weight);
    }

    private UUID insertCandidate(
            UUID requestId, UUID employeeId, String outcome, boolean recommended, String exceptionNote,
            UUID allocationId, String matchPercentage) {
        return jdbc.queryForObject("""
                insert into staffing_candidate (request_id, employee_id, outcome, match_percentage, recommended,
                    availability_pct, match_snapshot, exception_note, allocation_id, added_by)
                values (?, ?, ?, ?::numeric, ?, 50, '{}'::jsonb, ?, ?, ?) returning id
                """, UUID.class, requestId, employeeId, outcome, matchPercentage, recommended, exceptionNote,
                allocationId, ADMIN_USER);
    }

    private void insertHistory(UUID candidateId, String previous, String next) {
        jdbc.update("""
                insert into staffing_candidate_history (candidate_id, previous_outcome, new_outcome, changed_by)
                values (?, ?, ?, ?)
                """, candidateId, previous, next, ADMIN_USER);
    }
}
