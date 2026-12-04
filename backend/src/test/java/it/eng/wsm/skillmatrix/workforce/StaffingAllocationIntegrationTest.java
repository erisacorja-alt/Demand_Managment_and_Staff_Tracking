package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.enums.EmploymentStatus;
import it.eng.wsm.skillmatrix.workforce.enums.ProjectStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;

class StaffingAllocationIntegrationTest extends StaffingIntegrationTestBase {

    private static final String PMO = "pmo.user";

    @Test
    void accept_createsAllocationFromRequestDefaults_andFillsOnLastSlot() throws Exception {
        Skill java = newSkill("Java");
        LocalDate end = start.plusDays(90);
        UUID requestId = createRequest(2, 50, end, new SkillSpec(java, 3, true));
        Employee ann = skilled(java, "Ann");
        Employee bob = skilled(java, "Bob");
        UUID annCandidate = shortlist(requestId, ann, null);
        UUID bobCandidate = shortlist(requestId, bob, null);

        JsonNode first = json(accept(requestId, annCandidate, Map.of())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.candidate.outcome").value("ACCEPTED"))
                .andExpect(jsonPath("$.candidate.allocationId").exists())
                .andExpect(jsonPath("$.request.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.request.acceptedCount").value(1))
                .andExpect(jsonPath("$.request.remainingCount").value(1))
                .andExpect(jsonPath("$.request.fillState").value("PARTIAL"))
                .andExpect(jsonPath("$.request.filledAt").doesNotExist()));
        String allocationId = first.get("allocationId").asText();
        assertThat(first.get("candidate").get("allocationId").asText()).isEqualTo(allocationId);

        doGet(token("admin"), "/api/allocations/" + allocationId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employeeId").value(ann.getId().toString()))
                .andExpect(jsonPath("$.projectId").value(projectId.toString()))
                .andExpect(jsonPath("$.roleName").value("Java Developer"))
                .andExpect(jsonPath("$.allocationPct").value(50))
                .andExpect(jsonPath("$.startDate").value(start.toString()))
                .andExpect(jsonPath("$.endDate").value(end.toString()))
                .andExpect(jsonPath("$.overrideFlag").value(false));
        doGet(token("admin"), "/api/allocations/" + allocationId + "/comments")
                .andExpect(jsonPath("$[0].commentText").value(containsString("Staffing request " + requestId)));
        assertThat(jdbc.queryForObject("select count(*) from allocation_history where allocation_id = ?::uuid",
                Integer.class, allocationId)).isEqualTo(1);

        // Availability drops for the accepted employee.
        doGet(token(PMO), base(requestId) + "/matches?search=Ann")
                .andExpect(jsonPath("$.content[?(@.employeeId=='" + ann.getId() + "')].availabilityPct").value(50));

        accept(requestId, bobCandidate, Map.of("roleName", "Tech Lead", "allocationPct", 30, "comment", "Kick-off"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.request.status").value("FILLED"))
                .andExpect(jsonPath("$.request.fillState").value("COMPLETE"))
                .andExpect(jsonPath("$.request.acceptedCount").value(2))
                .andExpect(jsonPath("$.request.remainingCount").value(0))
                .andExpect(jsonPath("$.request.filledAt").exists());
        UUID bobAllocation = UUID.fromString(json(doGet(token(PMO), base(requestId) + "/candidates"))
                .get(1).get("allocationId").asText());
        doGet(token("admin"), "/api/allocations/" + bobAllocation)
                .andExpect(jsonPath("$.roleName").value("Tech Lead"))
                .andExpect(jsonPath("$.allocationPct").value(30));
        doGet(token("admin"), "/api/allocations/" + bobAllocation + "/comments")
                .andExpect(jsonPath("$[0].commentText").value(containsString("Kick-off")))
                .andExpect(jsonPath("$[0].commentText").value(containsString("Staffing request " + requestId)));

        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isEqualTo(2);
        assertThat(count("StaffingCandidate", annCandidate, "APPROVE")).isEqualTo(1);
        assertThat(count("Allocation", UUID.fromString(allocationId), "CREATE")).isEqualTo(1);
        assertThat(count("StaffingRequest", requestId, "CLOSE")).isEqualTo(1);

        doGet(token(PMO), base(requestId))
                .andExpect(jsonPath("$.status").value("FILLED"))
                .andExpect(jsonPath("$.fillState").value("COMPLETE"));
    }

    @Test
    void filledRequest_isTerminalAndRejectsEveryMutation() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee ann = skilled(java, "Ann");
        Employee bob = skilled(java, "Bob");
        UUID annCandidate = shortlist(requestId, ann, null);
        UUID bobCandidate = shortlist(requestId, bob, null);
        accept(requestId, annCandidate, Map.of()).andExpect(status().isCreated());

        accept(requestId, bobCandidate, Map.of()).andExpect(status().isConflict());
        accept(requestId, annCandidate, Map.of()).andExpect(status().isConflict());
        doPost(token(PMO), base(requestId) + "/candidates", Map.of("employeeId", newEmployee("Late").getId()))
                .andExpect(status().isConflict());
        doPut(token(PMO), base(requestId) + "/candidates/" + bobCandidate + "/outcome",
                StaffingCandidateIntegrationTest.outcome("REJECTED", "too late")).andExpect(status().isConflict());
        doPost(token(PMO), base(requestId) + "/cancel", Map.of("reason", "after filled")).andExpect(status().isConflict());
        doPut(token(PMO), base(requestId), requestBody(1, 50, null, new SkillSpec(java, 3, true)))
                .andExpect(status().isConflict());

        doGet(token(PMO), base(requestId) + "/candidates")
                .andExpect(jsonPath("$[1].outcome").value("PENDING"))
                .andExpect(jsonPath("$[1].allocationId").doesNotExist());
        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isEqualTo(1);
    }

    @Test
    void acceptTwice_failsTheSecondTimeWithoutASecondAllocation() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(java, 3, true));
        UUID candidateId = shortlist(requestId, skilled(java, "Ann"), null);

        accept(requestId, candidateId, Map.of()).andExpect(status().isCreated());
        accept(requestId, candidateId, Map.of()).andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isEqualTo(1);
        doGet(token(PMO), base(requestId)).andExpect(jsonPath("$.acceptedCount").value(1));
    }

    @Test
    void rejectedCandidate_cannotBeAcceptedUntilReconsidered() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        UUID candidateId = shortlist(requestId, skilled(java, "Ann"), null);
        doPut(token(PMO), base(requestId) + "/candidates/" + candidateId + "/outcome",
                StaffingCandidateIntegrationTest.outcome("REJECTED", "Declined")).andExpect(status().isOk());

        accept(requestId, candidateId, Map.of()).andExpect(status().isConflict());

        doPut(token(PMO), base(requestId) + "/candidates/" + candidateId + "/outcome",
                StaffingCandidateIntegrationTest.outcome("NEEDS_FOLLOW_UP", null)).andExpect(status().isConflict());
        doPut(token(PMO), base(requestId) + "/candidates/" + candidateId + "/outcome",
                StaffingCandidateIntegrationTest.outcome("PENDING", null)).andExpect(status().isOk());
        accept(requestId, candidateId, Map.of()).andExpect(status().isCreated());
    }

    @Test
    void conflict_returns400WithDetails_andLeavesNoStaffingStateBehind() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, start.plusDays(30), new SkillSpec(java, 3, true));
        Employee busy = skilled(java, "Busy");
        UUID otherProject = createProject();
        support.createAllocation(token("admin"), busy.getId(), otherProject, 80, start.minusDays(5), null, false, null);
        UUID candidateId = shortlist(requestId, busy, null);

        accept(requestId, candidateId, Map.of())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='totalAllocationPct')].message").value("130"))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='capacityPct')].message").value("100"))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='violatingDate')]").exists());

        assertNothingAccepted(requestId, candidateId, "IN_PROGRESS");

        accept(requestId, candidateId, Map.of("override", true))
                .andExpect(status().isBadRequest());
        assertNothingAccepted(requestId, candidateId, "IN_PROGRESS");
    }

    @Test
    void override_createsAllocationWithOverrideFlag_whenReasonIsGiven() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, start.plusDays(30), new SkillSpec(java, 3, true));
        Employee busy = skilled(java, "Busy");
        support.createAllocation(token("admin"), busy.getId(), createProject(), 80, start.minusDays(5), null, false, null);
        UUID candidateId = shortlist(requestId, busy, null);

        JsonNode accepted = json(accept(requestId, candidateId,
                Map.of("override", true, "reason", "Critical customer escalation"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.request.status").value("FILLED")));

        doGet(token("admin"), "/api/allocations/" + accepted.get("allocationId").asText())
                .andExpect(jsonPath("$.overrideFlag").value(true));
        assertThat(count("Allocation", UUID.fromString(accepted.get("allocationId").asText()), "OVERRIDE")).isEqualTo(1);
    }

    @Test
    void allocationRuleFailures_leaveTheStaffingStateUntouched() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(java, 3, true));
        Employee leaver = skilled(java, "Leaver");
        Employee stayer = skilled(java, "Stayer");
        UUID leaverCandidate = shortlist(requestId, leaver, null);
        UUID stayerCandidate = shortlist(requestId, stayer, null);

        leaver.setEmploymentStatus(EmploymentStatus.INACTIVE);
        employeeRepository.save(leaver);
        accept(requestId, leaverCandidate, Map.of()).andExpect(status().isBadRequest());
        assertNothingAccepted(requestId, leaverCandidate, "IN_PROGRESS");

        var project = projectRepository.findById(projectId).orElseThrow();
        project.setStatus(ProjectStatus.CLOSED);
        projectRepository.save(project);
        accept(requestId, stayerCandidate, Map.of()).andExpect(status().isBadRequest());
        assertNothingAccepted(requestId, stayerCandidate, "IN_PROGRESS");

        accept(requestId, stayerCandidate, Map.of("allocationPct", 0)).andExpect(status().isBadRequest());
    }

    @Test
    void concurrentAcceptsOfTheLastSlot_succeedExactlyOnce() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        UUID first = shortlist(requestId, skilled(java, "Ann"), null);
        UUID second = shortlist(requestId, skilled(java, "Bob"), null);

        List<Integer> statuses = runConcurrently(
                () -> accept(requestId, first, Map.of()).andReturn().getResponse().getStatus(),
                () -> accept(requestId, second, Map.of()).andReturn().getResponse().getStatus());

        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isEqualTo(1);
        doGet(token(PMO), base(requestId))
                .andExpect(jsonPath("$.status").value("FILLED"))
                .andExpect(jsonPath("$.acceptedCount").value(1));
    }

    @Test
    void concurrentAcceptsOfTheSameEmployeeAcrossRequests_cannotOverallocate() throws Exception {
        Skill java = newSkill("Java");
        UUID firstRequest = createRequest(1, 60, null, new SkillSpec(java, 3, true));
        UUID secondRequest = createRequest(1, 60, null, new SkillSpec(java, 3, true));
        Employee ann = skilled(java, "Ann");
        UUID firstCandidate = shortlist(firstRequest, ann, null);
        UUID secondCandidate = shortlist(secondRequest, ann, null);

        List<Integer> statuses = runConcurrently(
                () -> accept(firstRequest, firstCandidate, Map.of()).andReturn().getResponse().getStatus(),
                () -> accept(secondRequest, secondCandidate, Map.of()).andReturn().getResponse().getStatus());

        assertThat(statuses).containsExactlyInAnyOrder(201, 400);
        assertThat(jdbc.queryForObject("select count(*) from allocation where employee_id = ?", Integer.class,
                ann.getId())).isEqualTo(1);
    }

    private void assertNothingAccepted(UUID requestId, UUID candidateId, String requestStatus) throws Exception {
        doGet(token(PMO), base(requestId))
                .andExpect(jsonPath("$.status").value(requestStatus))
                .andExpect(jsonPath("$.acceptedCount").value(0))
                .andExpect(jsonPath("$.fillState").value("NOT_STARTED"))
                .andExpect(jsonPath("$.filledAt").doesNotExist());
        JsonNode candidate = null;
        for (JsonNode node : json(doGet(token(PMO), base(requestId) + "/candidates"))) {
            if (candidateId.toString().equals(node.get("id").asText())) {
                candidate = node;
            }
        }
        assertThat(candidate).isNotNull();
        assertThat(candidate.get("outcome").asText()).isEqualTo("PENDING");
        assertThat(candidate.get("allocationId").isNull()).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isZero();
        assertThat(jdbc.queryForObject(
                "select count(*) from staffing_candidate_history where candidate_id = ?", Integer.class, candidateId))
                .isEqualTo(1);
        assertThat(count("StaffingCandidate", candidateId, "APPROVE")).isZero();
        assertThat(count("StaffingRequest", requestId, "CLOSE")).isZero();
    }

    private List<Integer> runConcurrently(Callable<Integer> first, Callable<Integer> second) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<Integer>> futures = new ArrayList<>();
            for (Callable<Integer> task : List.of(first, second)) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    go.await();
                    return task.call();
                }));
            }
            ready.await();
            go.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> future : futures) {
                statuses.add(future.get());
            }
            return Collections.unmodifiableList(statuses);
        } finally {
            executor.shutdownNow();
        }
    }

    private Employee skilled(Skill skill, String name) {
        Employee employee = newEmployee(name);
        grant(employee, skill, 3);
        return employee;
    }

    private org.springframework.test.web.servlet.ResultActions accept(UUID requestId, UUID candidateId, Map<String, Object> body)
            throws Exception {
        return doPost(token(PMO), base(requestId) + "/candidates/" + candidateId + "/accept", new LinkedHashMap<>(body));
    }

    private UUID createProject() throws Exception {
        UUID clientId = support.createClient(token("admin"), "Other Client " + suffix + "-" + UUID.randomUUID());
        return support.createProject(token("admin"), clientId, "OTH-" + UUID.randomUUID().toString().substring(0, 8));
    }

    private int count(String entityName, UUID entityId, String action) {
        return jdbc.queryForObject(
                "select count(*) from audit_log where entity_name = ? and entity_id = ? and action = ?",
                Integer.class, entityName, entityId.toString(), action);
    }
}
