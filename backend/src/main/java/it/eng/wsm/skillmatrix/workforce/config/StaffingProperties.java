package it.eng.wsm.skillmatrix.workforce.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Module 03 matching parameters. A missing mandatory skill always blocks "recommended" (no toggle). */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.staffing")
public class StaffingProperties {

    private int recommendedThresholdPct = 80;
    private int mandatoryPoints = 2;
    private int preferredPoints = 1;
    private int openEndedHorizonDays = 365;
    private int exceptionNoteMinLength = 10;
}
