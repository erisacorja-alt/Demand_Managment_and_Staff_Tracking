package it.eng.wsm.skillmatrix.automation;

import static it.eng.wsm.skillmatrix.support.TestSeedData.EMPLOYEE_ONE;
import static it.eng.wsm.skillmatrix.support.TestSeedData.PASSWORD;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.zonky.test.db.AutoConfigureEmbeddedDatabase;
import it.eng.wsm.skillmatrix.support.IntegrationTestSupport;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureEmbeddedDatabase(provider = AutoConfigureEmbeddedDatabase.DatabaseProvider.ZONKY)
@ActiveProfiles("test")
class Module01RegressionAutomationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private IntegrationTestSupport api;

    @BeforeEach
    void setUp() {
        api = new IntegrationTestSupport(mockMvc, objectMapper);
    }

    @Test
    void auth_loginAndMe() throws Exception {
        String token = api.loginAndGetToken("admin", PASSWORD);
        api.authorized(get("/api/auth/me"), token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("admin"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void skills_catalogReadableByAllRoles() throws Exception {
        String employeeToken = api.loginAndGetToken("employee", PASSWORD);
        api.authorized(get("/api/skills?page=0&size=5"), employeeToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void skills_onlyAdminCanCreate() throws Exception {
        String adminToken = api.loginAndGetToken("admin", PASSWORD);
        String employeeToken = api.loginAndGetToken("employee", PASSWORD);
        UUID categoryId = UUID.fromString("c0000000-0000-0000-0000-000000000001");

        api.authorized(
                        post("/api/skills")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"name":"Automation Skill %s","categoryId":"%s","status":"ACTIVE"}
                                        """
                                        .formatted(UUID.randomUUID().toString().substring(0, 8), categoryId)),
                        adminToken)
                .andExpect(status().isCreated());

        api.authorized(
                        post("/api/skills")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"name":"Forbidden Skill","categoryId":"%s","status":"ACTIVE"}
                                        """
                                        .formatted(categoryId)),
                        employeeToken)
                .andExpect(status().isForbidden());
    }

    @Test
    void employee_canManageOwnSkills() throws Exception {
        String employeeToken = api.loginAndGetToken("employee", PASSWORD);
        UUID skillId = api.findSkillIdByName(api.loginAndGetToken("admin", PASSWORD), "React");

        api.authorized(
                        post("/api/me/skills")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {
                                          "skillId":"%s",
                                          "selfAssessedLevel":3,
                                          "yearsOfExperience":2.0
                                        }
                                        """
                                        .formatted(skillId)),
                        employeeToken)
                .andExpect(status().isCreated());

        api.authorized(get("/api/me/skills"), employeeToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.skillName=='React')]").exists());
    }

    @Test
    void manager_canListDirectReports() throws Exception {
        String managerToken = api.loginAndGetToken("manager", PASSWORD);
        api.authorized(get("/api/employees?page=0&size=20"), managerToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id=='" + EMPLOYEE_ONE + "')]").exists());
    }

    @Test
    void hr_canListEmployees() throws Exception {
        String hrToken = api.loginAndGetToken("hr", PASSWORD);
        api.authorized(get("/api/employees?page=0&size=5"), hrToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void auditLog_adminCanRead() throws Exception {
        String adminToken = api.loginAndGetToken("admin", PASSWORD);
        api.authorized(get("/api/audit-logs?page=0&size=5"), adminToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }
}
