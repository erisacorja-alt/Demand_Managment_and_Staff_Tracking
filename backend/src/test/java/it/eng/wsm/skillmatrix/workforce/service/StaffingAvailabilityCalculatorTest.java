package it.eng.wsm.skillmatrix.workforce.service;

import static org.assertj.core.api.Assertions.assertThat;

import it.eng.wsm.skillmatrix.workforce.config.StaffingProperties;
import it.eng.wsm.skillmatrix.workforce.service.StaffingAvailabilityCalculator.Availability;
import it.eng.wsm.skillmatrix.workforce.service.StaffingAvailabilityCalculator.Slice;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;

class StaffingAvailabilityCalculatorTest {

    private static final LocalDate START = LocalDate.of(2027, 3, 1);
    private static final LocalDate END = LocalDate.of(2027, 3, 31);

    private final StaffingAvailabilityCalculator calculator = new StaffingAvailabilityCalculator(new StaffingProperties());

    @Test
    void noAllocations_fullCapacity() {
        assertThat(calculator.compute(100, START, END, List.of())).isEqualTo(new Availability(100, 100));
    }

    @Test
    void allocationCoveringWholeRange_reducesBothValues() {
        var result = calculator.compute(100, START, END, List.of(new Slice(60, START.minusDays(5), null)));

        assertThat(result).isEqualTo(new Availability(40, 40));
    }

    @Test
    void allocationStartingMidRange_affectsMinimumButNotAvailabilityAtStart() {
        var result = calculator.compute(100, START, END, List.of(new Slice(60, START.plusDays(10), null)));

        assertThat(result).isEqualTo(new Availability(40, 100));
    }

    @Test
    void allocationEndedBeforeRange_isIgnored() {
        var result = calculator.compute(100, START, END, List.of(new Slice(80, START.minusDays(30), START.minusDays(1))));

        assertThat(result).isEqualTo(new Availability(100, 100));
    }

    @Test
    void allocationEndingOnRangeStart_countsOnThatDay() {
        var result = calculator.compute(100, START, END, List.of(new Slice(30, START.minusDays(10), START)));

        assertThat(result).isEqualTo(new Availability(70, 70));
    }

    @Test
    void allocationStartingAfterRange_isIgnored() {
        var result = calculator.compute(100, START, END, List.of(new Slice(80, END.plusDays(1), null)));

        assertThat(result).isEqualTo(new Availability(100, 100));
    }

    @Test
    void overlappingAllocations_usePeakConcurrentLoad() {
        var result = calculator.compute(100, START, END, List.of(
                new Slice(30, START.minusDays(2), START.plusDays(9)),
                new Slice(40, START.plusDays(5), START.plusDays(20)),
                new Slice(20, START.plusDays(25), null)));

        assertThat(result).isEqualTo(new Availability(30, 70));
    }

    @Test
    void partTimeCapacity_andNegativeAvailabilityAreReturnedRaw() {
        var result = calculator.compute(80, START, END, List.of(new Slice(50, START, END), new Slice(50, START, END)));

        assertThat(result).isEqualTo(new Availability(-20, -20));
    }

    @Test
    void openEndedRequest_usesConfiguredHorizon() {
        Slice lateAllocation = new Slice(50, START.plusDays(364), null);
        Slice beyondHorizon = new Slice(50, START.plusDays(366), null);

        assertThat(calculator.compute(100, START, null, List.of(lateAllocation)).availabilityPct()).isEqualTo(50);
        assertThat(calculator.compute(100, START, null, List.of(beyondHorizon)).availabilityPct()).isEqualTo(100);
        assertThat(calculator.resolveRangeEnd(START, null)).isEqualTo(START.plusDays(365));
    }

    @Test
    void sweepMatchesBruteForceDayLoop() {
        Random random = new Random(20261203L);
        for (int round = 0; round < 500; round++) {
            LocalDate start = START.plusDays(random.nextInt(60));
            LocalDate end = random.nextInt(4) == 0 ? null : start.plusDays(random.nextInt(90));
            int capacity = 20 * (1 + random.nextInt(5));
            List<Slice> slices = new ArrayList<>();
            int count = random.nextInt(8);
            for (int i = 0; i < count; i++) {
                LocalDate sliceStart = START.plusDays(random.nextInt(150) - 40);
                LocalDate sliceEnd = random.nextInt(3) == 0 ? null : sliceStart.plusDays(random.nextInt(120));
                slices.add(new Slice(10 * (1 + random.nextInt(10)), sliceStart, sliceEnd));
            }

            assertThat(calculator.compute(capacity, start, end, slices))
                    .as("round %d", round)
                    .isEqualTo(bruteForce(capacity, start, calculator.resolveRangeEnd(start, end), slices));
        }
    }

    private static Availability bruteForce(int capacity, LocalDate start, LocalDate rangeEnd, List<Slice> slices) {
        int max = 0;
        int atStart = 0;
        for (LocalDate day = start; !day.isAfter(rangeEnd); day = day.plusDays(1)) {
            int total = 0;
            for (Slice slice : slices) {
                boolean active = !slice.startDate().isAfter(day)
                        && (slice.endDate() == null || !slice.endDate().isBefore(day));
                if (active) {
                    total += slice.allocationPct();
                }
            }
            if (day.equals(start)) {
                atStart = total;
            }
            max = Math.max(max, total);
        }
        return new Availability(capacity - max, capacity - atStart);
    }
}
