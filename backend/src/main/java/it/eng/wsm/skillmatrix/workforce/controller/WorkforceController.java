package it.eng.wsm.skillmatrix.workforce.controller;

import it.eng.wsm.skillmatrix.workforce.dto.response.AvailabilityResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.BenchEntryResponseDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.WorkforceSummaryResponseDto;
import it.eng.wsm.skillmatrix.workforce.service.AvailabilityService;
import it.eng.wsm.skillmatrix.workforce.service.BenchService;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workforce")
@RequiredArgsConstructor
public class WorkforceController {

    private final AvailabilityService availabilityService;
    private final BenchService benchService;

    @GetMapping("/availability")
    public ResponseEntity<List<AvailabilityResponseDto>> getAvailability(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String orgUnit,
            @RequestParam(required = false) Integer minAvailablePct) {
        LocalDate asOfDate = date != null ? date : LocalDate.now();
        return ResponseEntity.ok(availabilityService.computeForAllEmployees(asOfDate, orgUnit, minAvailablePct));
    }

    @GetMapping("/bench")
    public ResponseEntity<List<BenchEntryResponseDto>> getBench(
            @RequestParam(defaultValue = "0") int horizon) {
        return ResponseEntity.ok(benchService.getBench(horizon));
    }

    @GetMapping("/summary")
    public ResponseEntity<WorkforceSummaryResponseDto> getSummary() {
        return ResponseEntity.ok(benchService.getSummary());
    }
}
