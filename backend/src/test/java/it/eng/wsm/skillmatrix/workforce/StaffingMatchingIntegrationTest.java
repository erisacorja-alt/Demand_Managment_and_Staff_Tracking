package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.enums.EmploymentStatus;
import it.eng.wsm.skillmatrix.enums.SkillStatus;
import it.eng.wsm.skillmatrix.enums.ValidationStatus;
import it.eng.wsm.skillmatrix.workforce.entity.EmployeeWorkforceProfile;
import it.eng.wsm.skillmatrix.workforce.repository.EmployeeWorkforceProfileRepository;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class StaffingMatchingIntegrationTest extends StaffingIntegrationTestBase {

    @Autowired
    private EmployeeWorkforceProfileRepository workforceProfileRepository;

    @Test
    void matches_scoreValidatedSkillsOnly_andRankByMatchPercentage() throws Exception {
        Skill java = newSkill("Java");
        Skill spring = newSkill("Spring");
        Skill docker = newSkill("Docker");
        UUID requestId = createRequest(1, 50, start.plusDays(30),
                new SkillSpec(java, 3, true), new SkillSpec(spring, 3, true), new SkillSpec(docker, 2, false));

        Employee ann = newEmployee("Ann");
        grant(ann, java, 4);
        grant(ann, spring, 3);
        grant(ann, docker, 2);
        Employee bob = newEmployee("Bob");
        grant(bob, java, 3);
        grant(bob, spring, 3);
        Employee cy = newEmployee("Cy");
        grant(cy, java, 3);
        grant(cy, docker, 3);
        Employee dee = newEmployee("Dee");
        grant(dee, java, 2);
        grant(dee, spring, 3);
        Employee eve = newEmployee("Eve");
        grant(eve, java, 5, ValidationStatus.SUBMITTED);
        grant(eve, spring, 5, ValidationStatus.DRAFT);
        grant(eve, docker, 5, ValidationStatus.REJECTED);
        Employee inactive = newEmployee("Gone");
        grant(inactive, java, 5);
        inactive.setEmploymentStatus(EmploymentStatus.INACTIVE);
        employeeRepository.save(inactive);

        doGet(token("pmo.user"), base(requestId) + "/matches?search=" + suffix)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(5))
                .andExpect(jsonPath("$.content[0].employeeName").value("Ann Tst" + suffix))
                .andExpect(jsonPath("$.content[0].matchPercentage").value(100.0))
                .andExpect(jsonPath("$.content[0].recommended").value(true))
                .andExpect(jsonPath("$.content[0].missingMandatory").value(false))
                .andExpect(jsonPath("$.content[0].matchedSkills.length()").value(3))
                .andExpect(jsonPath("$.content[0].employeeNumber").value(ann.getEmployeeNumber()))
                .andExpect(jsonPath("$.content[0].jobTitle").value("Engineer"))
                .andExpect(jsonPath("$.content[0].organizationUnit").value("Engineering"))
                .andExpect(jsonPath("$.content[0].availabilityPct").value(100))
                .andExpect(jsonPath("$.content[0].fitsRequestedAllocation").value(true))
                .andExpect(jsonPath("$.content[0].alreadyShortlisted").value(false))
                .andExpect(jsonPath("$.content[1].employeeName").value("Bob Tst" + suffix))
                .andExpect(jsonPath("$.content[1].matchPercentage").value(80.0))
                .andExpect(jsonPath("$.content[1].recommended").value(true))
                .andExpect(jsonPath("$.content[1].missingSkills[0].skillName").value(docker.getName()))
                .andExpect(jsonPath("$.content[1].missingSkills[0].validatedLevel").value(nullValue()))
                .andExpect(jsonPath("$.content[2].employeeName").value("Cy Tst" + suffix))
                .andExpect(jsonPath("$.content[2].matchPercentage").value(60.0))
                .andExpect(jsonPath("$.content[2].recommended").value(false))
                .andExpect(jsonPath("$.content[2].missingMandatory").value(true))
                .andExpect(jsonPath("$.content[3].employeeName").value("Dee Tst" + suffix))
                .andExpect(jsonPath("$.content[3].matchPercentage").value(40.0))
                .andExpect(jsonPath("$.content[3].belowLevelSkills[0].skillName").value(java.getName()))
                .andExpect(jsonPath("$.content[3].belowLevelSkills[0].validatedLevel").value(2))
                .andExpect(jsonPath("$.content[3].belowLevelSkills[0].requiredLevel").value(3))
                .andExpect(jsonPath("$.content[3].belowLevelSkills[0].mandatory").value(true))
                .andExpect(jsonPath("$.content[4].employeeName").value("Eve Tst" + suffix))
                .andExpect(jsonPath("$.content[4].matchPercentage").value(0.0))
                .andExpect(jsonPath("$.content[4].matchedSkills.length()").value(0))
                .andExpect(jsonPath("$.content[4].missingSkills.length()").value(3));
    }

    @Test
    void matches_ignoreSkillsThatBecameInactiveInTheCatalog() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, true));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 5);
        java.setStatus(SkillStatus.DEPRECATED);
        skillRepository.save(java);

        doGet(token("pmo.user"), base(requestId) + "/matches?search=" + suffix)
                .andExpect(jsonPath("$.content[0].matchPercentage").value(0.0))
                .andExpect(jsonPath("$.content[0].missingSkills[0].validatedLevel").value(nullValue()));
    }

    @Test
    void matches_breakTiesByAvailabilityThenName_andComputeAvailabilityOverTheRange() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(1, 50, start.plusDays(30), new SkillSpec(java, 3, true));
        Employee zed = newEmployee("Zed");
        Employee abe = newEmployee("Abe");
        Employee partTime = newEmployee("Part", new BigDecimal("0.80"));
        Employee busy = newEmployee("Busy");
        for (Employee employee : new Employee[] {zed, abe, partTime, busy}) {
            grant(employee, java, 3);
        }
        support.createAllocation(token("admin"), busy.getId(), projectId, 60, start.plusDays(10), null, false, null);

        doGet(token("pmo.user"), base(requestId) + "/matches?search=" + suffix)
                .andExpect(jsonPath("$.content[0].employeeName").value("Abe Tst" + suffix))
                .andExpect(jsonPath("$.content[1].employeeName").value("Zed Tst" + suffix))
                .andExpect(jsonPath("$.content[2].employeeName").value("Part Tst" + suffix))
                .andExpect(jsonPath("$.content[2].availabilityPct").value(80))
                .andExpect(jsonPath("$.content[2].fitsRequestedAllocation").value(true))
                .andExpect(jsonPath("$.content[3].employeeName").value("Busy Tst" + suffix))
                .andExpect(jsonPath("$.content[3].availabilityPct").value(40))
                .andExpect(jsonPath("$.content[3].availabilityAtStartPct").value(100))
                .andExpect(jsonPath("$.content[3].fitsRequestedAllocation").value(false));

        doGet(token("pmo.user"), base(requestId) + "/matches?onlyFitsAllocation=true&search=" + suffix)
                .andExpect(jsonPath("$.page.totalElements").value(3));
    }

    @Test
    void matches_supportMinMatchFilterAndPaging() throws Exception {
        Skill java = newSkill("Java");
        Skill spring = newSkill("Spring");
        UUID requestId = createRequest(1, 50, null, new SkillSpec(java, 3, false), new SkillSpec(spring, 3, false));
        Employee full = newEmployee("Full");
        grant(full, java, 3);
        grant(full, spring, 3);
        Employee half = newEmployee("Half");
        grant(half, java, 3);
        newEmployee("None");

        doGet(token("pmo.user"), base(requestId) + "/matches?minMatchPct=50&search=" + suffix)
                .andExpect(jsonPath("$.page.totalElements").value(2));
        doGet(token("pmo.user"), base(requestId) + "/matches?minMatchPct=100&search=" + suffix)
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].employeeName").value("Full Tst" + suffix));
        doGet(token("pmo.user"), base(requestId) + "/matches?size=1&page=1&search=" + suffix)
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].employeeName").value("Half Tst" + suffix))
                .andExpect(jsonPath("$.page.totalElements").value(3))
                .andExpect(jsonPath("$.page.totalPages").value(3));
        doGet(token("pmo.user"), base(requestId) + "/matches?size=1000&search=" + suffix)
                .andExpect(jsonPath("$.page.size").value(100));
    }

    @Test
    void matches_reportSeniorityAsInformationOnly() throws Exception {
        Skill java = newSkill("Java");
        Map<String, Object> body = requestBody(1, 50, null, new SkillSpec(java, 3, true));
        body.put("seniorityNeeded", "senior");
        UUID requestId = UUID.fromString(json(doPost(token("pmo.user"), "/api/staffing-requests", body)
                .andExpect(status().isCreated())).get("id").asText());

        Employee exact = newEmployee("Exact");
        Employee different = newEmployee("Diff");
        Employee unknown = newEmployee("Unknown");
        for (Employee employee : new Employee[] {exact, different, unknown}) {
            grant(employee, java, 3);
        }
        workforceProfileRepository.save(EmployeeWorkforceProfile.builder()
                .employee(exact).seniorityCode("Senior").effectiveDate(start.minusDays(10)).build());
        workforceProfileRepository.save(EmployeeWorkforceProfile.builder()
                .employee(different).seniorityCode("Junior").effectiveDate(start.minusDays(10)).build());
        workforceProfileRepository.save(EmployeeWorkforceProfile.builder()
                .employee(unknown).seniorityCode("Senior").effectiveDate(start.plusDays(10)).build());

        JsonNode page = json(doGet(token("pmo.user"), base(requestId) + "/matches?search=" + suffix)
                .andExpect(status().isOk()));
        for (JsonNode match : page.get("content")) {
            String name = match.get("employeeName").asText();
            assertThat(match.get("matchPercentage").asDouble()).isEqualTo(100.0);
            if (name.startsWith("Exact")) {
                assertThat(match.get("seniorityMatch").asText()).isEqualTo("EXACT");
                assertThat(match.get("currentSeniority").asText()).isEqualTo("Senior");
            } else if (name.startsWith("Diff")) {
                assertThat(match.get("seniorityMatch").asText()).isEqualTo("DIFFERENT");
            } else {
                assertThat(match.get("seniorityMatch").asText()).isEqualTo("UNKNOWN");
                assertThat(match.get("currentSeniority").isNull()).isTrue();
            }
        }
    }
}
