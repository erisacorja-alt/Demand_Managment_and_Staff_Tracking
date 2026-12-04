package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.enums.AuditAction;
import it.eng.wsm.skillmatrix.exception.ResourceNotFoundException;
import it.eng.wsm.skillmatrix.service.AuditService;
import it.eng.wsm.skillmatrix.workforce.dto.request.HorizontalNodeRequestDto;
import it.eng.wsm.skillmatrix.workforce.dto.response.HorizontalNodeResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.HorizontalNode;
import it.eng.wsm.skillmatrix.workforce.mapper.WorkforceMapper;
import it.eng.wsm.skillmatrix.workforce.repository.HorizontalNodeRepository;
import it.eng.wsm.skillmatrix.workforce.repository.ProjectRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class HorizontalNodeService {

    private static final String ENTITY_NAME = "HorizontalNode";

    private final HorizontalNodeRepository horizontalNodeRepository;
    private final ProjectRepository projectRepository;
    private final WorkforceMapper workforceMapper;
    private final AuditService auditService;
    private final WorkforceSecuritySupport securitySupport;

    @Transactional(readOnly = true)
    public List<HorizontalNodeResponseDto> findAllActive() {
        User currentUser = securitySupport.resolveCurrentUser();
        securitySupport.assertWorkforceCatalogRead(currentUser);
        return horizontalNodeRepository.findByActiveTrueOrderByLevelAscNameAsc().stream()
                .map(workforceMapper::toHorizontalNodeResponseDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public HorizontalNodeResponseDto findById(UUID id) {
        User currentUser = securitySupport.resolveCurrentUser();
        securitySupport.assertWorkforceCatalogRead(currentUser);
        return workforceMapper.toHorizontalNodeResponseDto(findNodeOrThrow(id));
    }

    public HorizontalNodeResponseDto create(HorizontalNodeRequestDto dto) {
        User currentUser = securitySupport.resolveCurrentUser();
        securitySupport.assertWorkforceCatalogWrite(currentUser);

        HorizontalNode node = new HorizontalNode();
        applyRequest(dto, node, null);
        HorizontalNode saved = horizontalNodeRepository.save(node);

        HorizontalNodeResponseDto response = workforceMapper.toHorizontalNodeResponseDto(saved);
        auditService.logWorkforceAction(ENTITY_NAME, saved.getId(), AuditAction.CREATE, currentUser, null, response, null);
        return response;
    }

    public HorizontalNodeResponseDto update(UUID id, HorizontalNodeRequestDto dto) {
        User currentUser = securitySupport.resolveCurrentUser();
        securitySupport.assertWorkforceCatalogWrite(currentUser);

        HorizontalNode node = findNodeOrThrow(id);
        HorizontalNodeResponseDto oldDto = workforceMapper.toHorizontalNodeResponseDto(node);
        applyRequest(dto, node, id);
        HorizontalNode saved = horizontalNodeRepository.save(node);

        HorizontalNodeResponseDto newDto = workforceMapper.toHorizontalNodeResponseDto(saved);
        auditService.logWorkforceAction(ENTITY_NAME, saved.getId(), AuditAction.UPDATE, currentUser, oldDto, newDto, null);
        return newDto;
    }

    public void deactivate(UUID id) {
        User currentUser = securitySupport.resolveCurrentUser();
        securitySupport.assertWorkforceCatalogWrite(currentUser);

        HorizontalNode node = findNodeOrThrow(id);
        if (horizontalNodeRepository.existsByParentId(id)) {
            throw new IllegalStateException("Cannot deactivate a horizontal node that still has child nodes");
        }
        if (projectRepository.countByHorizontalNodeId(id) > 0) {
            throw new IllegalStateException("Cannot deactivate a horizontal node linked to projects");
        }

        HorizontalNodeResponseDto oldDto = workforceMapper.toHorizontalNodeResponseDto(node);
        node.setActive(false);
        HorizontalNode saved = horizontalNodeRepository.save(node);
        HorizontalNodeResponseDto newDto = workforceMapper.toHorizontalNodeResponseDto(saved);
        auditService.logWorkforceAction(ENTITY_NAME, saved.getId(), AuditAction.UPDATE, currentUser, oldDto, newDto, "deactivated");
    }

    HorizontalNode findNodeOrThrow(UUID id) {
        return horizontalNodeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Horizontal node not found with id: " + id));
    }

    private void applyRequest(HorizontalNodeRequestDto dto, HorizontalNode node, UUID currentId) {
        node.setLevel(dto.getLevel());
        node.setName(dto.getName().trim());
        node.setCode(trimToNull(dto.getCode()));
        if (dto.getActive() != null) {
            node.setActive(dto.getActive());
        }

        if (dto.getParentId() == null) {
            node.setParent(null);
            return;
        }

        if (currentId != null && dto.getParentId().equals(currentId)) {
            throw new IllegalArgumentException("A horizontal node cannot be its own parent");
        }

        HorizontalNode parent = findNodeOrThrow(dto.getParentId());
        node.setParent(parent);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
