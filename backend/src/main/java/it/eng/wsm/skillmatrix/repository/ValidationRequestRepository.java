package it.eng.wsm.skillmatrix.repository;

import it.eng.wsm.skillmatrix.entity.ValidationRequest;
import it.eng.wsm.skillmatrix.enums.ValidationRequestStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

@Repository
public interface ValidationRequestRepository
        extends JpaRepository<ValidationRequest, UUID>, JpaSpecificationExecutor<ValidationRequest> {

    Page<ValidationRequest> findByEmployeeId(UUID employeeId, Pageable pageable);

    Page<ValidationRequest> findByReviewedById(UUID reviewedById, Pageable pageable);

    Page<ValidationRequest> findByReviewedByIdAndStatus(UUID reviewedById, ValidationRequestStatus status, Pageable pageable);

    Page<ValidationRequest> findByStatus(ValidationRequestStatus status, Pageable pageable);

    List<ValidationRequest> findByEmployeeIdAndStatus(UUID employeeId, ValidationRequestStatus status);
}

