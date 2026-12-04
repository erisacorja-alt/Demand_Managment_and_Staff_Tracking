package it.eng.wsm.skillmatrix.workforce.service;

import static org.assertj.core.api.Assertions.assertThat;

import it.eng.wsm.skillmatrix.workforce.service.StaffingMatchScorer.RequestedSkill;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StaffingMatchScorerTest {

    private static final UUID JAVA = UUID.randomUUID();
    private static final UUID SPRING = UUID.randomUUID();
    private static final UUID DOCKER = UUID.randomUUID();

    private static final List<RequestedSkill> WORKED_EXAMPLE = List.of(
            new RequestedSkill(JAVA, "Java", 3, true, 2),
            new RequestedSkill(SPRING, "Spring Boot", 3, true, 2),
            new RequestedSkill(DOCKER, "Docker", 2, false, 1));

    @Test
    void workedExample_ann_matchesEverything() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(JAVA, 4, SPRING, 3, DOCKER, 2), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("100.00");
        assertThat(result.recommended()).isTrue();
        assertThat(result.missingMandatory()).isFalse();
        assertThat(result.matchedSkills()).hasSize(3);
    }

    @Test
    void workedExample_bob_isRecommendedAtThreshold() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(JAVA, 3, SPRING, 3), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("80.00");
        assertThat(result.recommended()).isTrue();
        assertThat(result.missingSkills()).extracting("skillName").containsExactly("Docker");
        assertThat(result.missingSkills().get(0).getValidatedLevel()).isNull();
    }

    @Test
    void workedExample_cy_isNotRecommendedBecauseMandatoryMissing() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(JAVA, 3, DOCKER, 3), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("60.00");
        assertThat(result.recommended()).isFalse();
        assertThat(result.missingMandatory()).isTrue();
    }

    @Test
    void workedExample_dee_reportsBelowLevelSkillSeparately() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(JAVA, 2, SPRING, 3), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("40.00");
        assertThat(result.recommended()).isFalse();
        assertThat(result.missingMandatory()).isTrue();
        assertThat(result.belowLevelSkills()).extracting("skillName").containsExactly("Java");
        assertThat(result.belowLevelSkills().get(0).getValidatedLevel()).isEqualTo(2);
        assertThat(result.matchedSkills()).extracting("skillName").containsExactly("Spring Boot");
        assertThat(result.missingSkills()).extracting("skillName").containsExactly("Docker");
    }

    @Test
    void thresholdBoundary_7999OutOf10000IsNotRecommended_8000IsRecommended() {
        List<RequestedSkill> below = List.of(
                new RequestedSkill(JAVA, "Java", 1, false, 7999),
                new RequestedSkill(SPRING, "Spring Boot", 1, false, 2001));
        List<RequestedSkill> exact = List.of(
                new RequestedSkill(JAVA, "Java", 1, false, 8000),
                new RequestedSkill(SPRING, "Spring Boot", 1, false, 2000));

        var justBelow = StaffingMatchScorer.score(below, Map.of(JAVA, 1), 80);
        var atThreshold = StaffingMatchScorer.score(exact, Map.of(JAVA, 1), 80);

        assertThat(justBelow.matchPercentage()).isEqualByComparingTo("79.99");
        assertThat(justBelow.recommended()).isFalse();
        assertThat(atThreshold.matchPercentage()).isEqualByComparingTo("80.00");
        assertThat(atThreshold.recommended()).isTrue();
    }

    @Test
    void missingMandatoryAlwaysBlocksRecommended_evenAtHighScore() {
        List<RequestedSkill> skills = List.of(
                new RequestedSkill(JAVA, "Java", 3, true, 1),
                new RequestedSkill(SPRING, "Spring Boot", 3, false, 9));

        var result = StaffingMatchScorer.score(skills, Map.of(SPRING, 3), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("90.00");
        assertThat(result.missingMandatory()).isTrue();
        assertThat(result.recommended()).isFalse();
    }

    @Test
    void zeroMatches_scoresZero() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(), 80);

        assertThat(result.matchPercentage()).isEqualByComparingTo("0.00");
        assertThat(result.recommended()).isFalse();
        assertThat(result.missingSkills()).hasSize(3);
    }

    @Test
    void roundsHalfUpToTwoDecimals() {
        List<RequestedSkill> skills = List.of(
                new RequestedSkill(JAVA, "Java", 1, false, 1),
                new RequestedSkill(SPRING, "Spring Boot", 1, false, 1),
                new RequestedSkill(DOCKER, "Docker", 1, false, 1));

        assertThat(StaffingMatchScorer.score(skills, Map.of(JAVA, 1), 80).matchPercentage())
                .isEqualByComparingTo("33.33");
        assertThat(StaffingMatchScorer.score(skills, Map.of(JAVA, 1, SPRING, 1), 80).matchPercentage())
                .isEqualByComparingTo("66.67");
    }

    @Test
    void thresholdComesFromConfiguration() {
        var result = StaffingMatchScorer.score(WORKED_EXAMPLE, Map.of(JAVA, 3, SPRING, 3), 90);

        assertThat(result.matchPercentage()).isEqualByComparingTo("80.00");
        assertThat(result.recommended()).isFalse();
    }
}
