package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.HorizontalNode;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface HorizontalNodeRepository extends JpaRepository<HorizontalNode, UUID> {

    List<HorizontalNode> findByActiveTrueOrderByLevelAscNameAsc();

    List<HorizontalNode> findByParentId(UUID parentId);

    boolean existsByParentId(UUID parentId);
}
