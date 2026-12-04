package it.eng.wsm.skillmatrix.workforce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "vertical_taxonomy")
@Getter
@Setter
public class VerticalTaxonomy {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "vertical_n1", nullable = false, length = 200)
    private String verticalN1;

    @Column(name = "vertical_n2", length = 200)
    private String verticalN2;
}
