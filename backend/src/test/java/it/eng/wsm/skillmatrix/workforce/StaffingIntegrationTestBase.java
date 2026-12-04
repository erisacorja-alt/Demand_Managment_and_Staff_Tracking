package it.eng.wsm.skillmatrix.workforce;

import static io.zonky.test.db.AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY;
import static it.eng.wsm.skillmatrix.support.TestSeedData.PASSWORD;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.EmployeeSkill;
import it.eng.wsm.skillmatrix.entity.Skill;
import it.eng.wsm.skillmatrix.enums.EmploymentStatus;
import it.eng.wsm.skillmatrix.enums.ValidationStatus;
import it.eng.wsm.skillmatrix.repository.EmployeeRepository;
import it.eng.wsm.skillmatrix.repository.EmployeeSkillRepository;
import it.eng.wsm.skillmatrix.repository.SkillCategoryRepository;
import it.eng.wsm.skillmatrix.repository.SkillRepository;
import it.eng.wsm.skillmatrix.support.IntegrationTestSupport;
import it.eng.wsm.skillmatrix.workforce.repository.ProjectRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Shared fixtures for the Module 03 integration tests; every test creates its own uniquely suffixed data. */
@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureEmbeddedDatabase(provider = ZONKY)
@ActiveProfiles("test")
abstract class StaffingIntegrationTestBase {

    private static final UUID TECHNICAL_CATEGORY = UUID.fromString("c0000000-0000-0000-0000-000000000001");
    private static final Map<String, String> TOKENS = new ConcurrentHashMap<>();

    record SkillSpec(Skill skill, int level, boolean mandatory) {
    }

    @Autowired
    protected MockMvc mockMvc;
    @Autowired
    protected ObjectMapper objectMapper;
    @Autowired
    protected JdbcTemplate jdbc;
    @Autowired
    protected SkillRepository skillRepository;
    @Autowired
    protected SkillCategoryRepository skillCategoryRepository;
    @Autowired
    protected EmployeeRepository employeeRepository;
    @Autowired
    protected EmployeeSkillRepository employeeSkillRepository;
    @Autowired
    protected ProjectRepository projectRepository;

    protected IntegrationTestSupport support;
    protected String suffix;
    protected UUID projectId;
    protected LocalDate start;

    private int sequence;

    @BeforeEach
    void setUpBase() throws Exception {
        support = new IntegrationTestSupport(mockMvc, objectMapper);
        suffix = UUID.randomUUID().toString().substring(0, 8);
        sequence = 0;
        start = LocalDate.now().plusDays(30);
        UUID clientId = support.createClient(token("admin"), "Staffing Client " + suffix);
        projectId = support.createProject(token("admin"), clientId, "STF-" + suffix);
    }

    protected String token(String username) {
        return TOKENS.computeIfAbsent(username, name -> {
            try {
                return support.loginAndGetToken(name, PASSWORD);
            } catch (Exception ex) {
                throw new IllegalStateException(ex);
            }
        });
    }

    protected ResultActions doGet(String token, String path) throws Exception {
        return mockMvc.perform(get(path).header("Authorization", "Bearer " + token));
    }

    protected ResultActions doPost(String token, String path, Object body) throws Exception {
        return mockMvc.perform(post(path)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body == null ? Map.of() : body)));
    }

    protected ResultActions doPut(String token, String path, Object body) throws Exception {
        return mockMvc.perform(put(path)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));
    }

    protected JsonNode json(ResultActions actions) throws Exception {
        return objectMapper.readTree(actions.andReturn().getResponse().getContentAsString());
    }

    protected Skill newSkill(String label) {
        return skillRepository.save(Skill.builder()
                .name(label + " " + suffix + "-" + (++sequence))
                .category(skillCategoryRepository.findById(TECHNICAL_CATEGORY).orElseThrow())
                .build());
    }

    protected Employee newEmployee(String firstName) {
        return newEmployee(firstName, BigDecimal.ONE);
    }

    protected Employee newEmployee(String firstName, BigDecimal contractFte) {
        int number = ++sequence;
        return employeeRepository.save(Employee.builder()
                .employeeNumber("T" + suffix + "-" + number)
                .firstName(firstName)
                .lastName("Tst" + suffix)
                .email("t" + suffix + "-" + number + "@example.test")
                .jobTitle("Engineer")
                .organizationUnit("Engineering")
                .employmentStatus(EmploymentStatus.ACTIVE)
                .contractFte(contractFte)
                .build());
    }

    protected void grant(Employee employee, Skill skill, int level) {
        grant(employee, skill, level, ValidationStatus.VALIDATED);
    }

    protected void grant(Employee employee, Skill skill, int level, ValidationStatus status) {
        employeeSkillRepository.save(EmployeeSkill.builder()
                .employee(employee)
                .skill(skill)
                .selfAssessedLevel(5)
                .managerValidatedLevel(status == ValidationStatus.VALIDATED ? level : null)
                .validationStatus(status)
                .lastUpdatedDate(Instant.now())
                .build());
    }

    protected Map<String, Object> requestBody(int resources, int allocationPct, LocalDate endDate, SkillSpec... skills) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("projectId", projectId);
        body.put("requestedRole", "Java Developer");
        body.put("numberOfResources", resources);
        body.put("allocationPct", allocationPct);
        body.put("startDate", start.toString());
        body.put("endDate", endDate != null ? endDate.toString() : null);
        List<Map<String, Object>> skillBodies = new ArrayList<>();
        for (SkillSpec spec : skills) {
            Map<String, Object> skill = new LinkedHashMap<>();
            skill.put("skillId", spec.skill().getId());
            skill.put("requiredLevel", spec.level());
            skill.put("mandatory", spec.mandatory());
            skillBodies.add(skill);
        }
        body.put("skills", skillBodies);
        return body;
    }

    protected UUID createRequest(int resources, int allocationPct, LocalDate endDate, SkillSpec... skills)
            throws Exception {
        JsonNode created = json(doPost(token("pmo.user"), "/api/staffing-requests",
                requestBody(resources, allocationPct, endDate, skills))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isCreated()));
        return UUID.fromString(created.get("id").asText());
    }

    protected UUID shortlist(UUID requestId, Employee employee, String exceptionNote) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("employeeId", employee.getId());
        body.put("exceptionNote", exceptionNote);
        JsonNode created = json(doPost(token("pmo.user"), "/api/staffing-requests/" + requestId + "/candidates", body)
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isCreated()));
        return UUID.fromString(created.get("id").asText());
    }

    protected String base(UUID requestId) {
        return "/api/staffing-requests/" + requestId;
    }
}
