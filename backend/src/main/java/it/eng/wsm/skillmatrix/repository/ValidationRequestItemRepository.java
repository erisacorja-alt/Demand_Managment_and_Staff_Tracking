package it.eng.wsm.skillmatrix.repository;

import it.eng.wsm.skillmatrix.entity.ValidationRequestItem;
import it.eng.wsm.skillmatrix.enums.ValidationRequestStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ValidationRequestItemRepository extends JpaRepository<ValidationRequestItem, UUID> {

    List<ValidationRequestItem> findByValidationRequestId(UUID validationRequestId);

    boolean existsByValidationRequestIdAndStatus(UUID validationRequestId, ValidationRequestStatus status);
}

