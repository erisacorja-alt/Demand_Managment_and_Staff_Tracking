package it.eng.wsm.skillmatrix.workforce.repository;

import it.eng.wsm.skillmatrix.workforce.entity.VerticalTaxonomy;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface VerticalTaxonomyRepository extends JpaRepository<VerticalTaxonomy, UUID> {

    List<VerticalTaxonomy> findAllByOrderByVerticalN1AscVerticalN2Asc();
}
