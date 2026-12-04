package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.EmployeeSkill;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.enums.EmploymentStatus;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StaffingCandidateIntegrationTest extends StaffingIntegrationTestBase {

    private static final String PMO = "pmo.user";

    @Test
    void firstShortlist_movesRequestToInProgress_andStoresSnapshot() throws Exception {
        Skill java = newSkill("Java");
        Skill docker = newSkill("Docker");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(java, 3, true), new SkillSpec(docker, 2, false));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 4);
        grant(ann, docker, 2);
        Employee bob = newEmployee("Bob");
        grant(bob, java, 3);

        doGet(token(PMO), base(requestId)).andExpect(jsonPath("$.status").value("OPEN"));

        UUID annCandidate = shortlist(requestId, ann, null);
        doGet(token(PMO), base(requestId))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.candidateCount").value(1))
                .andExpect(jsonPath("$.fillState").value("NOT_STARTED"));

        shortlist(requestId, bob, "Referral from the team lead");
        doGet(token(PMO), base(requestId)).andExpect(jsonPath("$.candidateCount").value(2));

        doGet(token(PMO), base(requestId) + "/candidates")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(annCandidate.toString()))
                .andExpect(jsonPath("$[0].requestId").value(requestId.toString()))
                .andExpect(jsonPath("$[0].projectId").value(projectId.toString()))
                .andExpect(jsonPath("$[0].employeeId").value(ann.getId().toString()))
                .andExpect(jsonPath("$[0].employeeNumber").value(ann.getEmployeeNumber()))
                .andExpect(jsonPath("$[0].employeeName").value("Ann Tst" + suffix))
                .andExpect(jsonPath("$[0].outcome").value("PENDING"))
                .andExpect(jsonPath("$[0].matchPercentage").value(100.0))
                .andExpect(jsonPath("$[0].recommended").value(true))
                .andExpect(jsonPath("$[0].missingMandatory").value(false))
                .andExpect(jsonPath("$[0].availabilityPct").value(100))
                .andExpect(jsonPath("$[0].matchedSkills.length()").value(2))
                .andExpect(jsonPath("$[0].allocationId").doesNotExist())
                .andExpect(jsonPath("$[1].matchPercentage").value(66.67))
                .andExpect(jsonPath("$[1].missingSkills[0].skillName").value(docker.getName()));

        doGet(token(PMO), base(requestId) + "/matches?search=" + suffix)
                .andExpect(jsonPath("$.content[0].alreadyShortlisted").value(true));

        // The stored snapshot is not rewritten when the employee's skills change later.
        EmployeeSkill skill = employeeSkillRepository.findByEmployeeIdAndSkillId(ann.getId(), java.getId()).orElseThrow();
        skill.setManagerValidatedLevel(1);
        employeeSkillRepository.save(skill);
        doGet(token(PMO), base(requestId) + "/candidates")
                .andExpect(jsonPath("$[0].matchPercentage").value(100.0))
                .andExpect(jsonPath("$[0].matchedSkills[0].validatedLevel").value(4));
    }

    @Test
    void shortlist_rejectsDuplicatesInactiveAndUnknownEmployees() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 3);
        shortlist(requestId, ann, null);

        doPost(token(PMO), base(requestId) + "/candidates", Map.of("employeeId", ann.getId()))
                .andExpect(status().isConflict());

        Employee gone = newEmployee("Gone");
        gone.setEmploymentStatus(EmploymentStatus.INACTIVE);
        employeeRepository.save(gone);
        doPost(token(PMO), base(requestId) + "/candidates", Map.of("employeeId", gone.getId()))
                .andExpect(status().isBadRequest());
        doPost(token(PMO), base(requestId) + "/candidates", Map.of("employeeId", UUID.randomUUID()))
                .andExpect(status().isNotFound());
        doPost(token(PMO), base(requestId) + "/candidates", Map.of())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='employeeId')]").exists());
        doGet(token(PMO), base(requestId) + "/candidates").andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void shortlist_requiresExceptionNoteForNotRecommendedCandidates() throws Exception {
        Skill java = newSkill("Java");
        Skill spring = newSkill("Spring");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true), new SkillSpec(spring, 3, false));
        Employee cy = newEmployee("Cy");
        grant(cy, spring, 3);

        doPost(token(PMO), base(requestId) + "/candidates", Map.of("employeeId", cy.getId()))
                .andExpect(status().isBadRequest());
        doPost(token(PMO), base(requestId) + "/candidates",
                Map.of("employeeId", cy.getId(), "exceptionNote", "          "))
                .andExpect(status().isBadRequest());
        doPost(token(PMO), base(requestId) + "/candidates",
                Map.of("employeeId", cy.getId(), "exceptionNote", "too short"))
                .andExpect(status().isBadRequest());
        doGet(token(PMO), base(requestId)).andExpect(jsonPath("$.status").value("OPEN"));

        doPost(token(PMO), base(requestId) + "/candidates",
                Map.of("employeeId", cy.getId(), "exceptionNote", "Client asked for Cy by name"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recommended").value(false))
                .andExpect(jsonPath("$.missingMandatory").value(true))
                .andExpect(jsonPath("$.exceptionNote").value("Client asked for Cy by name"))
                .andExpect(jsonPath("$.matchPercentage").value(33.33));
    }

    @Test
    void outcome_followsTransitionTableAndNoteRules() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 3);
        UUID candidateId = shortlist(requestId, ann, null);
        String path = base(requestId) + "/candidates/" + candidateId + "/outcome";

        doPut(token(PMO), path, outcome("ACCEPTED", null)).andExpect(status().isBadRequest());
        doPut(token(PMO), path, outcome("REJECTED", null)).andExpect(status().isBadRequest());
        doPut(token(PMO), path, outcome("REJECTED", "  ")).andExpect(status().isBadRequest());
        doPut(token(PMO), path, outcome("PENDING", null)).andExpect(status().isConflict());
        doPut(token(PMO), path, outcome("BOGUS", null)).andExpect(status().isBadRequest());

        doPut(token(PMO), path, outcome("NEEDS_FOLLOW_UP", "Waiting for the PM"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("NEEDS_FOLLOW_UP"))
                .andExpect(jsonPath("$.outcomeNote").value("Waiting for the PM"))
                .andExpect(jsonPath("$.outcomeChangedAt").exists());
        doPut(token(PMO), path, outcome("REJECTED", "Client declined"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("REJECTED"));
        doPut(token(PMO), path, outcome("NEEDS_FOLLOW_UP", "x")).andExpect(status().isConflict());
        doPut(token(PMO), path, outcome("PENDING", "Reconsidered"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("PENDING"));

        doPut(token(PMO), base(requestId) + "/candidates/" + UUID.randomUUID() + "/outcome", outcome("PENDING", null))
                .andExpect(status().isNotFound());

        JsonNode history = json(doGet(token(PMO), base(requestId) + "/history").andExpect(status().isOk()));
        assertThat(history).hasSize(4);
        assertThat(history.get(0).get("previousOutcome").asText()).isEqualTo("REJECTED");
        assertThat(history.get(0).get("newOutcome").asText()).isEqualTo("PENDING");
        assertThat(history.get(0).get("note").asText()).isEqualTo("Reconsidered");
        assertThat(history.get(0).get("employeeName").asText()).isEqualTo("Ann Tst" + suffix);
        assertThat(history.get(0).get("changedByName").asText()).isEqualTo(PMO);
        assertThat(history.get(0).get("candidateId").asText()).isEqualTo(candidateId.toString());
        assertThat(history.get(3).get("previousOutcome").isNull()).isTrue();
        assertThat(history.get(3).get("newOutcome").asText()).isEqualTo("PENDING");
    }

    @Test
    void candidateOfAnotherRequest_isNotReachableThroughThisRequest() throws Exception {
        Skill java = newSkill("Java");
        UUID first = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        UUID second = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 3);
        UUID candidateOfFirst = shortlist(first, ann, null);

        doPut(token(PMO), base(second) + "/candidates/" + candidateOfFirst + "/outcome", outcome("REJECTED", "nope"))
                .andExpect(status().isNotFound());
        doPost(token(PMO), base(second) + "/candidates/" + candidateOfFirst + "/accept", Map.of())
                .andExpect(status().isNotFound());
        doGet(token(PMO), base(first) + "/candidates")
                .andExpect(jsonPath("$[0].outcome").value("PENDING"));
        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isZero();
    }

    @Test
    void auditSnapshots_neverContainNotesOrSkillLevels() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee cy = newEmployee("Cy");
        UUID candidateId = shortlist(requestId, cy, "SECRET-exception-note-42");
        doPut(token(PMO), base(requestId) + "/candidates/" + candidateId + "/outcome",
                outcome("REJECTED", "SECRET-reject-note-42")).andExpect(status().isOk());
        doPost(token(PMO), base(requestId) + "/cancel", Map.of("reason", "SECRET-cancel-reason-42"))
                .andExpect(status().isOk());

        Integer rows = jdbc.queryForObject("""
                select count(*) from audit_log
                where entity_name in ('StaffingRequest', 'StaffingCandidate')
                  and entity_id in (?, ?)
                """, Integer.class, requestId.toString(), candidateId.toString());
        Integer leaks = jdbc.queryForObject("""
                select count(*) from audit_log
                where entity_name in ('StaffingRequest', 'StaffingCandidate')
                  and entity_id in (?, ?)
                  and (coalesce(old_value_json, '') || coalesce(new_value_json, '') || coalesce(comment, ''))
                      ~* '(secret|level|note|reason)'
                """, Integer.class, requestId.toString(), candidateId.toString());
        assertThat(rows).isGreaterThanOrEqualTo(5);
        assertThat(leaks).isZero();
        assertThat(jdbc.queryForObject("""
                select count(*) from audit_log where entity_name = 'StaffingRequest'
                  and entity_id = ? and action = 'CLOSE'
                """, Integer.class, requestId.toString())).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from audit_log where entity_name = 'StaffingCandidate'
                  and entity_id = ? and action = 'REJECT'
                """, Integer.class, candidateId.toString())).isEqualTo(1);
    }

    static Map<String, Object> outcome(String outcome, String note) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("outcome", outcome);
        body.put("note", note);
        return body;
    }
}
