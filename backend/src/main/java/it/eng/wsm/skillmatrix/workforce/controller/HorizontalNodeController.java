package it.eng.wsm.skillmatrix.workforce.controller;

import it.eng.wsm.skillmatrix.workforce.dto.request.HorizontalNodeRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.HorizontalNodeResponseDto;
import it.eng.wsm.skillmatrix.workforce.service.HorizontalNodeService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/horizontal-nodes")
@RequiredArgsConstructor
public class HorizontalNodeController {

    private final HorizontalNodeService horizontalNodeService;

    @GetMapping
    public ResponseEntity<List<HorizontalNodeResponseDto>> findAll() {
        return ResponseEntity.ok(horizontalNodeService.findAllActive());
    }

    @GetMapping("/{id}")
    public ResponseEntity<HorizontalNodeResponseDto> findById(@PathVariable UUID id) {
        return ResponseEntity.ok(horizontalNodeService.findById(id));
    }

    @PostMapping
    public ResponseEntity<HorizontalNodeResponseDto> create(@Valid @RequestBody HorizontalNodeRequestDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(horizontalNodeService.create(dto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<HorizontalNodeResponseDto> update(
            @PathVariable UUID id,
            @Valid @RequestBody HorizontalNodeRequestDto dto) {
        return ResponseEntity.ok(horizontalNodeService.update(id, dto));
    }
}
