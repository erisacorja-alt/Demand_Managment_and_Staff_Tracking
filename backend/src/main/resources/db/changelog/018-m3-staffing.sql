--liquibase formatted sql

--changeset m3:1
--comment: Create staffing_request table
CREATE TABLE staffing_request (
    id                   UUID          NOT NULL DEFAULT gen_random_uuid(),
    project_id           UUID          NOT NULL,
    requested_role       VARCHAR(200)  NOT NULL,
    number_of_resources  INT           NOT NULL CHECK (number_of_resources >= 1),
    allocation_pct       INT           NOT NULL CHECK (allocation_pct BETWEEN 1 AND 100),
    seniority_needed     VARCHAR(100),
    range_code           VARCHAR(100),
    start_date           DATE          NOT NULL,
    end_date             DATE,
    status               VARCHAR(20)   NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN','IN_PROGRESS','FILLED','CANCELLED')),
    notes                TEXT,
    filled_at            TIMESTAMP,
    cancel_reason        TEXT,
    cancelled_at         TIMESTAMP,
    cancelled_by         UUID,
    created_by           UUID          NOT NULL,
    updated_by           UUID          NOT NULL,
    created_at           TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at           TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT pk_staffing_request PRIMARY KEY (id),
    CONSTRAINT fk_staffing_request_project FOREIGN KEY (project_id) REFERENCES project(id),
    CONSTRAINT fk_staffing_request_created_by FOREIGN KEY (created_by) REFERENCES "user"(id),
    CONSTRAINT fk_staffing_request_updated_by FOREIGN KEY (updated_by) REFERENCES "user"(id),
    CONSTRAINT fk_staffing_request_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES "user"(id),
    CONSTRAINT chk_staffing_request_dates CHECK (end_date IS NULL OR start_date <= end_date),
    CONSTRAINT chk_staffing_request_filled CHECK (status <> 'FILLED' OR filled_at IS NOT NULL),
    CONSTRAINT chk_staffing_request_cancelled
        CHECK (status <> 'CANCELLED' OR (cancel_reason IS NOT NULL AND btrim(cancel_reason) <> ''))
);
CREATE INDEX idx_staffing_request_project_id ON staffing_request(project_id);
CREATE INDEX idx_staffing_request_status ON staffing_request(status);
CREATE INDEX idx_staffing_request_dates ON staffing_request(start_date, end_date);
CREATE INDEX idx_staffing_request_created_by ON staffing_request(created_by);
--rollback DROP TABLE staffing_request;

--changeset m3:2
--comment: Create staffing_request_skill table
CREATE TABLE staffing_request_skill (
    id              UUID      NOT NULL DEFAULT gen_random_uuid(),
    request_id      UUID      NOT NULL,
    skill_id        UUID      NOT NULL,
    required_level  INT       NOT NULL,
    mandatory       BOOLEAN   NOT NULL DEFAULT TRUE,
    weight          INT       NOT NULL CHECK (weight BETWEEN 1 AND 10),
    CONSTRAINT pk_staffing_request_skill PRIMARY KEY (id),
    CONSTRAINT fk_staffing_request_skill_request FOREIGN KEY (request_id) REFERENCES staffing_request(id),
    CONSTRAINT fk_staffing_request_skill_skill FOREIGN KEY (skill_id) REFERENCES skill(id),
    CONSTRAINT fk_staffing_request_skill_knowledge_level FOREIGN KEY (required_level) REFERENCES knowledge_level(id),
    CONSTRAINT uq_staffing_request_skill_request_skill UNIQUE (request_id, skill_id)
);
CREATE INDEX idx_staffing_request_skill_request_id ON staffing_request_skill(request_id);
CREATE INDEX idx_staffing_request_skill_skill_id ON staffing_request_skill(skill_id);
--rollback DROP TABLE staffing_request_skill;

--changeset m3:3
--comment: Create staffing_candidate table
CREATE TABLE staffing_candidate (
    id                  UUID          NOT NULL DEFAULT gen_random_uuid(),
    request_id          UUID          NOT NULL,
    employee_id         UUID          NOT NULL,
    outcome             VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
        CHECK (outcome IN ('PENDING','NEEDS_FOLLOW_UP','ACCEPTED','REJECTED')),
    match_percentage    NUMERIC(5,2)  NOT NULL CHECK (match_percentage BETWEEN 0 AND 100),
    recommended         BOOLEAN       NOT NULL,
    availability_pct    INT           NOT NULL,
    match_snapshot      JSONB         NOT NULL,
    exception_note      TEXT,
    outcome_note        TEXT,
    outcome_changed_at  TIMESTAMP,
    outcome_changed_by  UUID,
    allocation_id       UUID,
    added_by            UUID          NOT NULL,
    created_at          TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT pk_staffing_candidate PRIMARY KEY (id),
    CONSTRAINT fk_staffing_candidate_request FOREIGN KEY (request_id) REFERENCES staffing_request(id),
    CONSTRAINT fk_staffing_candidate_employee FOREIGN KEY (employee_id) REFERENCES employee(id),
    CONSTRAINT fk_staffing_candidate_outcome_changed_by FOREIGN KEY (outcome_changed_by) REFERENCES "user"(id),
    CONSTRAINT fk_staffing_candidate_allocation FOREIGN KEY (allocation_id) REFERENCES allocation(id),
    CONSTRAINT fk_staffing_candidate_added_by FOREIGN KEY (added_by) REFERENCES "user"(id),
    CONSTRAINT uq_staffing_candidate_request_employee UNIQUE (request_id, employee_id),
    CONSTRAINT chk_staffing_candidate_exception_note
        CHECK (recommended OR (exception_note IS NOT NULL AND btrim(exception_note) <> '')),
    CONSTRAINT chk_staffing_candidate_accepted
        CHECK ((outcome = 'ACCEPTED') = (allocation_id IS NOT NULL))
);
CREATE INDEX idx_staffing_candidate_request_id ON staffing_candidate(request_id);
CREATE INDEX idx_staffing_candidate_employee_id ON staffing_candidate(employee_id);
CREATE INDEX idx_staffing_candidate_outcome ON staffing_candidate(outcome);
CREATE UNIQUE INDEX uq_staffing_candidate_allocation_id
    ON staffing_candidate(allocation_id) WHERE allocation_id IS NOT NULL;
--rollback DROP TABLE staffing_candidate;

--changeset m3:4
--comment: Create append-only staffing_candidate_history table
CREATE TABLE staffing_candidate_history (
    id                UUID         NOT NULL DEFAULT gen_random_uuid(),
    candidate_id      UUID         NOT NULL,
    previous_outcome  VARCHAR(20),
    new_outcome       VARCHAR(20)  NOT NULL,
    note              TEXT,
    changed_by        UUID         NOT NULL,
    changed_at        TIMESTAMP    NOT NULL DEFAULT now(),
    CONSTRAINT pk_staffing_candidate_history PRIMARY KEY (id),
    CONSTRAINT fk_staffing_candidate_history_candidate FOREIGN KEY (candidate_id) REFERENCES staffing_candidate(id),
    CONSTRAINT fk_staffing_candidate_history_changed_by FOREIGN KEY (changed_by) REFERENCES "user"(id),
    CONSTRAINT chk_staffing_candidate_history_previous_outcome
        CHECK (previous_outcome IS NULL OR previous_outcome IN ('PENDING','NEEDS_FOLLOW_UP','ACCEPTED','REJECTED')),
    CONSTRAINT chk_staffing_candidate_history_new_outcome
        CHECK (new_outcome IN ('PENDING','NEEDS_FOLLOW_UP','ACCEPTED','REJECTED'))
);
CREATE INDEX idx_staffing_candidate_history_candidate_id ON staffing_candidate_history(candidate_id);
--rollback DROP TABLE staffing_candidate_history;
