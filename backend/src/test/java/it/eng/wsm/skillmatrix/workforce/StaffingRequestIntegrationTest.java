package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsStringIgnoringCase;
import static org.hamcrest.Matchers.equalToIgnoringCase;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.enums.SkillStatus;
import it.eng.wsm.skillmatrix.workforce.enums.ProjectStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StaffingRequestIntegrationTest extends StaffingIntegrationTestBase {

    @Test
    void create_returnsOpenRequestWithServerAssignedWeights() throws Exception {
        Skill java = newSkill("Java");
        Skill docker = newSkill("Docker");
        Map<String, Object> body = requestBody(2, 50, start.plusDays(90),
                new SkillSpec(java, 3, true), new SkillSpec(docker, 2, false));
        body.put("seniorityNeeded", "Senior");
        body.put("rangeCode", "R4");
        body.put("notes", "  needs onsite days ");

        json(doPost(token("pmo.user"), "/api/staffing-requests", body)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.projectId").value(projectId.toString()))
                .andExpect(jsonPath("$.projectCode").value(equalToIgnoringCase("STF-" + suffix)))
                .andExpect(jsonPath("$.projectName").value(containsStringIgnoringCase("STF-" + suffix)))
                .andExpect(jsonPath("$.requestedRole").value("Java Developer"))
                .andExpect(jsonPath("$.numberOfResources").value(2))
                .andExpect(jsonPath("$.allocationPct").value(50))
                .andExpect(jsonPath("$.seniorityNeeded").value("Senior"))
                .andExpect(jsonPath("$.rangeCode").value("R4"))
                .andExpect(jsonPath("$.notes").value("needs onsite days"))
                .andExpect(jsonPath("$.startDate").value(start.toString()))
                .andExpect(jsonPath("$.endDate").value(start.plusDays(90).toString()))
                .andExpect(jsonPath("$.acceptedCount").value(0))
                .andExpect(jsonPath("$.remainingCount").value(2))
                .andExpect(jsonPath("$.fillState").value("NOT_STARTED"))
                .andExpect(jsonPath("$.candidateCount").value(0))
                .andExpect(jsonPath("$.filledAt").doesNotExist())
                .andExpect(jsonPath("$.skills.length()").value(2))
                .andExpect(jsonPath("$.skills[0].skillName").value(java.getName()))
                .andExpect(jsonPath("$.skills[0].mandatory").value(true))
                .andExpect(jsonPath("$.skills[0].weight").value(2))
                .andExpect(jsonPath("$.skills[0].requiredLevel").value(3))
                .andExpect(jsonPath("$.skills[1].mandatory").value(false))
                .andExpect(jsonPath("$.skills[1].weight").value(1))
                .andExpect(jsonPath("$.createdAt").exists()));
    }

    @Test
    void create_rejectsInvalidInput() throws Exception {
        Skill java = newSkill("Java");
        Skill deprecated = newSkill("Legacy");
        deprecated.setStatus(SkillStatus.DEPRECATED);
        skillRepository.save(deprecated);
        SkillSpec valid = new SkillSpec(java, 3, true);
        String pmo = token("pmo.user");

        Map<String, Object> noSkills = requestBody(1, 50, null);
        doPost(pmo, "/api/staffing-requests", noSkills)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='skills')]").exists());

        Map<String, Object> badPct = requestBody(1, 101, null, valid);
        doPost(pmo, "/api/staffing-requests", badPct)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='allocationPct')]").exists());

        Map<String, Object> zeroResources = requestBody(0, 50, null, valid);
        doPost(pmo, "/api/staffing-requests", zeroResources)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='numberOfResources')]").exists());

        Map<String, Object> badLevel = requestBody(1, 50, null, new SkillSpec(java, 6, true));
        doPost(pmo, "/api/staffing-requests", badLevel).andExpect(status().isBadRequest());

        Map<String, Object> blankRole = requestBody(1, 50, null, valid);
        blankRole.put("requestedRole", "   ");
        doPost(pmo, "/api/staffing-requests", blankRole).andExpect(status().isBadRequest());

        doPost(pmo, "/api/staffing-requests", requestBody(1, 50, start.minusDays(1), valid))
                .andExpect(status().isBadRequest());

        doPost(pmo, "/api/staffing-requests", requestBody(1, 50, null, valid, new SkillSpec(java, 2, false)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Duplicate skill in request: " + java.getId()));

        doPost(pmo, "/api/staffing-requests", requestBody(1, 50, null, new SkillSpec(deprecated, 2, false)))
                .andExpect(status().isBadRequest());

        Map<String, Object> unknownSkill = requestBody(1, 50, null, valid);
        ((List<Map<String, Object>>) unknownSkill.get("skills")).get(0).put("skillId", UUID.randomUUID());
        doPost(pmo, "/api/staffing-requests", unknownSkill).andExpect(status().isBadRequest());

        Map<String, Object> unknownProject = requestBody(1, 50, null, valid);
        unknownProject.put("projectId", UUID.randomUUID());
        doPost(pmo, "/api/staffing-requests", unknownProject).andExpect(status().isNotFound());

        var project = projectRepository.findById(projectId).orElseThrow();
        project.setStatus(ProjectStatus.CLOSED);
        projectRepository.save(project);
        doPost(pmo, "/api/staffing-requests", requestBody(1, 50, null, valid)).andExpect(status().isBadRequest());
    }

    @Test
    void malformedEnumsAreClientErrors_notServerErrors() throws Exception {
        doGet(token("pmo.user"), "/api/staffing-requests?status=BOGUS").andExpect(status().isBadRequest());
        doGet(token("pmo.user"), "/api/staffing-requests?startFrom=not-a-date").andExpect(status().isBadRequest());
    }

    @Test
    void update_replacesSkillsInPlace_onlyWhileOpen() throws Exception {
        Skill s1 = newSkill("S1");
        Skill s2 = newSkill("S2");
        Skill s3 = newSkill("S3");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(s1, 3, true), new SkillSpec(s2, 2, false));

        Map<String, Object> update = requestBody(3, 80, start.plusDays(60),
                new SkillSpec(s1, 4, false), new SkillSpec(s3, 1, true));
        update.put("requestedRole", "Updated Role");
        json(doPut(token("pmo.user"), base(requestId), update)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requestedRole").value("Updated Role"))
                .andExpect(jsonPath("$.numberOfResources").value(3))
                .andExpect(jsonPath("$.allocationPct").value(80))
                .andExpect(jsonPath("$.remainingCount").value(3))
                .andExpect(jsonPath("$.skills.length()").value(2))
                .andExpect(jsonPath("$.skills[0].skillId").value(s3.getId().toString()))
                .andExpect(jsonPath("$.skills[0].weight").value(2))
                .andExpect(jsonPath("$.skills[1].skillId").value(s1.getId().toString()))
                .andExpect(jsonPath("$.skills[1].requiredLevel").value(4))
                .andExpect(jsonPath("$.skills[1].weight").value(1)));
        assertThat(jdbc.queryForObject(
                "select count(*) from staffing_request_skill where request_id = ?", Integer.class, requestId))
                .isEqualTo(2);

        var employee = newEmployee("Cand");
        grant(employee, s3, 1);
        grant(employee, s1, 4);
        shortlist(requestId, employee, null);

        doGet(token("pmo.user"), base(requestId))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.candidateCount").value(1));
        doPut(token("pmo.user"), base(requestId), update).andExpect(status().isConflict());
    }

    @Test
    void cancel_requiresReason_isTerminalAndKeepsReadOnly() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        String pmo = token("pmo.user");

        doPost(pmo, base(requestId) + "/cancel", Map.of("reason", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='reason')]").exists());

        doPost(pmo, base(requestId) + "/cancel", Map.of("reason", "Customer postponed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancelReason").value("Customer postponed"))
                .andExpect(jsonPath("$.cancelledAt").exists());

        doPost(pmo, base(requestId) + "/cancel", Map.of("reason", "again")).andExpect(status().isConflict());
        doPut(pmo, base(requestId), requestBody(1, 50, null, new SkillSpec(java, 3, true)))
                .andExpect(status().isConflict());
        var employee = newEmployee("Late");
        doPost(pmo, base(requestId) + "/candidates", Map.of("employeeId", employee.getId()))
                .andExpect(status().isConflict());
        doGet(pmo, base(requestId)).andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void cancel_isAllowedFromInProgress() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(java, 3, true));
        var employee = newEmployee("Prog");
        grant(employee, java, 3);
        shortlist(requestId, employee, null);

        doPost(token("admin"), base(requestId) + "/cancel", Map.of("reason", "No longer needed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void list_filtersSortsAndClampsPaging() throws Exception {
        Skill java = newSkill("Java");
        SkillSpec spec = new SkillSpec(java, 3, true);
        String pmo = token("pmo.user");
        UUID first = createRequestWithRole("Alpha-" + suffix, 1, start.plusDays(1), spec);
        UUID second = createRequestWithRole("Beta-" + suffix, 2, start.plusDays(10), spec);
        createRequestWithRole("Gamma-" + suffix, 1, start.plusDays(20), spec);
        doPost(pmo, base(second) + "/cancel", Map.of("reason", "Cancelled for list test")).andExpect(status().isOk());

        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&sort=requestedRole,asc")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].requestedRole").value("Alpha-" + suffix))
                .andExpect(jsonPath("$.content[2].requestedRole").value("Gamma-" + suffix))
                .andExpect(jsonPath("$.content[0].skills.length()").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(3));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&status=CANCELLED")
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(second.toString()));
        doGet(pmo, "/api/staffing-requests?search=beta-" + suffix.toUpperCase())
                .andExpect(jsonPath("$.page.totalElements").value(1));
        doGet(pmo, "/api/staffing-requests?search=STF-" + suffix)
                .andExpect(jsonPath("$.page.totalElements").value(3));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&startFrom=" + start.plusDays(5)
                + "&startTo=" + start.plusDays(15))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(second.toString()));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&fillState=NOT_STARTED")
                .andExpect(jsonPath("$.page.totalElements").value(3));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&fillState=PARTIAL")
                .andExpect(jsonPath("$.page.totalElements").value(0));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&size=500")
                .andExpect(jsonPath("$.page.size").value(100));
        doGet(pmo, "/api/staffing-requests?projectId=" + projectId + "&page=1&size=2")
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.page.totalPages").value(2));
        doGet(pmo, "/api/staffing-requests?sort=notes,asc").andExpect(status().isBadRequest());
        doGet(pmo, "/api/staffing-requests?sort=nonexistent,asc").andExpect(status().isBadRequest());
        assertThat(first).isNotEqualTo(second);
    }

    @Test
    void summary_countsLifecycleAndHeadcountGap() throws Exception {
        Skill java = newSkill("Java");
        SkillSpec spec = new SkillSpec(java, 3, true);
        String pmo = token("pmo.user");
        JsonNode before = json(doGet(pmo, "/api/staffing-requests/summary").andExpect(status().isOk()));

        UUID open = createRequest(3, 50, null, spec);
        UUID cancelled = createRequest(1, 50, null, spec);
        doPost(pmo, base(cancelled) + "/cancel", Map.of("reason", "Summary test")).andExpect(status().isOk());

        JsonNode after = json(doGet(pmo, "/api/staffing-requests/summary").andExpect(status().isOk()));
        assertThat(after.get("openCount").asLong() - before.get("openCount").asLong()).isEqualTo(1);
        assertThat(after.get("cancelledCount").asLong() - before.get("cancelledCount").asLong()).isEqualTo(1);
        assertThat(after.get("openHeadcountGap").asLong() - before.get("openHeadcountGap").asLong()).isEqualTo(3);
        assertThat(after.get("startingSoonUnstaffedCount").asLong()
                - before.get("startingSoonUnstaffedCount").asLong()).isEqualTo(1);

        var employee = newEmployee("Sum");
        grant(employee, java, 3);
        shortlist(open, employee, null);
        JsonNode inProgress = json(doGet(pmo, "/api/staffing-requests/summary"));
        assertThat(inProgress.get("openCount").asLong() - before.get("openCount").asLong()).isZero();
        assertThat(inProgress.get("inProgressCount").asLong() - before.get("inProgressCount").asLong()).isEqualTo(1);
    }

    @Test
    void unknownRequest_returnsNotFound() throws Exception {
        String pmo = token("pmo.user");
        String missing = base(UUID.randomUUID());

        doGet(pmo, missing).andExpect(status().isNotFound());
        doGet(pmo, missing + "/matches").andExpect(status().isNotFound());
        doGet(pmo, missing + "/candidates").andExpect(status().isNotFound());
        doGet(pmo, missing + "/history").andExpect(status().isNotFound());
        doPost(pmo, missing + "/cancel", Map.of("reason", "x")).andExpect(status().isNotFound());
        doPut(pmo, missing, requestBody(1, 50, null, new SkillSpec(newSkill("Any"), 2, true)))
                .andExpect(status().isNotFound());
    }

    private UUID createRequestWithRole(String role, int resources, LocalDate startDate, SkillSpec spec) throws Exception {
        Map<String, Object> body = requestBody(resources, 50, null, spec);
        body.put("requestedRole", role);
        body.put("startDate", startDate.toString());
        JsonNode created = json(doPost(token("pmo.user"), "/api/staffing-requests", body)
                .andExpect(status().isCreated()));
        return UUID.fromString(created.get("id").asText());
    }
}
