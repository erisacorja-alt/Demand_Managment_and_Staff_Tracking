package it.eng.wsm.skillmatrix.workforce.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import it.eng.wsm.skillmatrix.workforce.dto.response.SkillMatchItemDto;
import java.util.List;

/** Match detail persisted on a candidate when it is shortlisted (later skill changes never rewrite it). */
public record StaffingMatchSnapshot(
        List<SkillMatchItemDto> matchedSkills,
        List<SkillMatchItemDto> missingSkills,
        List<SkillMatchItemDto> belowLevelSkills,
        boolean missingMandatory) {

    public String toJson(ObjectMapper objectMapper) {
        try {
            return objectMapper.writeValueAsString(this);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize match snapshot", ex);
        }
    }

    public static StaffingMatchSnapshot fromJson(ObjectMapper objectMapper, String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<StaffingMatchSnapshot>() { });
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to read match snapshot", ex);
        }
    }
}
