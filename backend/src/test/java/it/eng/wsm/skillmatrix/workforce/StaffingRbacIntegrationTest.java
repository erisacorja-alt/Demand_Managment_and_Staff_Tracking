package it.eng.wsm.skillmatrix.workforce;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import it.eng.wsm.skillmatrix.entity.Employee;
import it.eng.wsm.skillmatrix.entity.Skill;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.ResultActions;

class StaffingRbacIntegrationTest extends StaffingIntegrationTestBase {

    private static final List<String> DENIED_USERS = List.of("manager", "hr", "hrbp.user", "employee");

    private record Call(HttpMethod method, String path, Object body) {
    }

    @Test
    void everyOtherRole_isForbiddenOnEveryStaffingEndpoint() throws Exception {
        Skill java = newSkill("Java");
        UUID requestId = createRequest(2, 50, null, new SkillSpec(java, 3, true));
        Employee ann = newEmployee("Ann");
        grant(ann, java, 3);
        UUID candidateId = shortlist(requestId, ann, null);
        Employee bob = newEmployee("Bob");
        grant(bob, java, 3);

        Map<String, Object> outcome = new LinkedHashMap<>();
        outcome.put("outcome", "NEEDS_FOLLOW_UP");
        List<Call> calls = List.of(
                new Call(HttpMethod.GET, "/api/staffing-requests", null),
                new Call(HttpMethod.GET, "/api/staffing-requests/summary", null),
                new Call(HttpMethod.POST, "/api/staffing-requests",
                        requestBody(1, 50, null, new SkillSpec(java, 3, true))),
                new Call(HttpMethod.GET, base(requestId), null),
                new Call(HttpMethod.PUT, base(requestId), requestBody(1, 50, null, new SkillSpec(java, 3, true))),
                new Call(HttpMethod.POST, base(requestId) + "/cancel", Map.of("reason", "denied")),
                new Call(HttpMethod.GET, base(requestId) + "/matches", null),
                new Call(HttpMethod.GET, base(requestId) + "/candidates", null),
                new Call(HttpMethod.POST, base(requestId) + "/candidates", Map.of("employeeId", bob.getId())),
                new Call(HttpMethod.PUT, base(requestId) + "/candidates/" + candidateId + "/outcome", outcome),
                new Call(HttpMethod.POST, base(requestId) + "/candidates/" + candidateId + "/accept", Map.of()),
                new Call(HttpMethod.GET, base(requestId) + "/history", null));

        for (String user : DENIED_USERS) {
            for (Call call : calls) {
                perform(token(user), call)
                        .andExpect(status().isForbidden());
            }
        }
        for (Call call : calls) {
            assertThat(perform(null, call).andReturn().getResponse().getStatus())
                    .as("unauthenticated %s %s", call.method(), call.path())
                    .isIn(401, 403);
        }

        doGet(token("pmo.user"), base(requestId))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.candidateCount").value(1));
        doGet(token("pmo.user"), base(requestId) + "/candidates")
                .andExpect(jsonPath("$[0].outcome").value("PENDING"));
        assertThat(jdbc.queryForObject("select count(*) from allocation where project_id = ?", Integer.class, projectId))
                .isZero();
    }

    @Test
    void adminAndPmo_canRunTheWholeStaffingFlow() throws Exception {
        for (String user : List.of("admin", "pmo.user")) {
            Skill java = newSkill("Java");
            String token = token(user);
            Map<String, Object> body = requestBody(1, 50, null, new SkillSpec(java, 3, true));

            doGet(token, "/api/staffing-requests").andExpect(status().isOk());
            doGet(token, "/api/staffing-requests/summary").andExpect(status().isOk());
            UUID requestId = UUID.fromString(json(doPost(token, "/api/staffing-requests", body)
                    .andExpect(status().isCreated())).get("id").asText());
            UUID cancelled = UUID.fromString(json(doPost(token, "/api/staffing-requests", body)
                    .andExpect(status().isCreated())).get("id").asText());
            doGet(token, base(requestId)).andExpect(status().isOk());
            doPut(token, base(requestId), body).andExpect(status().isOk());

            Employee ann = newEmployee("Ann-" + user.charAt(0));
            grant(ann, java, 3);
            doGet(token, base(requestId) + "/matches?search=" + ann.getEmployeeNumber()).andExpect(status().isOk())
                    .andExpect(jsonPath("$.page.totalElements").value(1));
            UUID candidateId = UUID.fromString(json(doPost(token, base(requestId) + "/candidates",
                    Map.of("employeeId", ann.getId())).andExpect(status().isCreated())).get("id").asText());
            doGet(token, base(requestId) + "/candidates").andExpect(status().isOk());
            Map<String, Object> outcome = new LinkedHashMap<>();
            outcome.put("outcome", "NEEDS_FOLLOW_UP");
            doPut(token, base(requestId) + "/candidates/" + candidateId + "/outcome", outcome)
                    .andExpect(status().isOk());
            doPost(token, base(requestId) + "/candidates/" + candidateId + "/accept", Map.of())
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.request.status").value("FILLED"));
            doGet(token, base(requestId) + "/history").andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(3));
            doPost(token, base(cancelled) + "/cancel", Map.of("reason", "RBAC flow cleanup"))
                    .andExpect(status().isOk());
        }
    }

    private ResultActions perform(String token, Call call) throws Exception {
        if (call.method() == HttpMethod.GET) {
            var builder = get(call.path());
            if (token != null) {
                builder.header("Authorization", "Bearer " + token);
            }
            return mockMvc.perform(builder);
        }
        if (token == null) {
            return mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .request(call.method(), call.path())
                    .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(call.body())));
        }
        return call.method() == HttpMethod.POST
                ? doPost(token, call.path(), call.body())
                : doPut(token, call.path(), call.body());
    }
}
