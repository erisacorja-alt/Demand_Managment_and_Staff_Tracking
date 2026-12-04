package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.workforce.config.StaffingProperties;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Minimum availability over a date range using an event sweep (no per-day loop).
 * Active semantics match {@link AllocationLifecycleSupport#isActiveOnDate}: start <= day <= end, or open-ended.
 */
@Component
@RequiredArgsConstructor
public class StaffingAvailabilityCalculator {

    private final StaffingProperties properties;

    public record Slice(int allocationPct, LocalDate startDate, LocalDate endDate) {
    }

    public record Availability(int availabilityPct, int availabilityAtStartPct) {
    }

    public LocalDate resolveRangeEnd(LocalDate startDate, LocalDate endDate) {
        return endDate != null ? endDate : startDate.plusDays(properties.getOpenEndedHorizonDays());
    }

    public Availability compute(int capacityPct, LocalDate startDate, LocalDate endDate, List<Slice> slices) {
        LocalDate rangeEnd = resolveRangeEnd(startDate, endDate);

        Map<LocalDate, Integer> deltas = new TreeMap<>();
        int allocatedAtStart = 0;
        for (Slice slice : slices) {
            LocalDate from = slice.startDate().isAfter(startDate) ? slice.startDate() : startDate;
            LocalDate to = slice.endDate() == null || slice.endDate().isAfter(rangeEnd) ? rangeEnd : slice.endDate();
            if (from.isAfter(to)) {
                continue;
            }
            deltas.merge(from, slice.allocationPct(), Integer::sum);
            deltas.merge(to.plusDays(1), -slice.allocationPct(), Integer::sum);
            if (!from.isAfter(startDate)) {
                allocatedAtStart += slice.allocationPct();
            }
        }

        int running = 0;
        int maxAllocated = 0;
        for (Map.Entry<LocalDate, Integer> event : deltas.entrySet()) {
            running += event.getValue();
            if (!event.getKey().isAfter(rangeEnd)) {
                maxAllocated = Math.max(maxAllocated, running);
            }
        }
        return new Availability(capacityPct - maxAllocated, capacityPct - allocatedAtStart);
    }
}
