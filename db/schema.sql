-- İstanbul mall indoor maps — PostgreSQL / PostGIS schema
--
-- IMDF 1.0.0 (OGC 20-094) is the canonical model. Geometry is WGS84
-- (EPSG:4326). Everything IMDF has no place for lives in sidecar tables keyed
-- by feature id: provenance, the mall's own floor labels and unit numbers,
-- gate names and hours, connector attributes.
--
-- Datasets are immutable: a venue's features belong to a dataset_version, and
-- a published version is never edited — a change creates a new draft version.
-- That is what makes diff, review and rollback possible. Triggers enforce it
-- (see "Publication rules"); db/tests/constraints.sql exercises them.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- People, roles, audit
-- ---------------------------------------------------------------------
CREATE TYPE user_role AS ENUM ('editor', 'reviewer', 'admin', 'mall_partner', 'surveyor');

CREATE TABLE app_user (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email         text NOT NULL UNIQUE,
    display_name  text NOT NULL,
    role          user_role NOT NULL,
    -- A mall partner may only see and edit the malls they operate.
    partner_mall_ids text[] NOT NULL DEFAULT '{}',
    created_at    timestamptz NOT NULL DEFAULT now(),
    disabled_at   timestamptz
);

-- Every data edit is logged. Rows are only ever inserted.
CREATE TABLE audit_log (
    id          bigserial PRIMARY KEY,
    at          timestamptz NOT NULL DEFAULT now(),
    actor_id    uuid REFERENCES app_user (id),
    action      text NOT NULL,              -- insert | update | delete | publish | rollback | sign_off …
    entity      text NOT NULL,              -- table name
    entity_id   text NOT NULL,
    version_id  uuid,
    before      jsonb,
    after       jsonb,
    note        text
);
CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id);

-- ---------------------------------------------------------------------
-- Mall registry
-- ---------------------------------------------------------------------
CREATE TYPE mall_status AS ENUM ('open', 'closed', 'renovating', 'renamed', 'unknown');
CREATE TYPE data_grade AS ENUM ('A', 'B', 'C', 'D', 'E', '?');

CREATE TABLE mall (
    id                  text PRIMARY KEY,           -- readable slug, e.g. "istinyepark-sariyer"
    name                text NOT NULL,
    name_source         text,
    name_verified       boolean NOT NULL DEFAULT false,
    aliases             jsonb NOT NULL DEFAULT '[]',   -- [{name, source}]
    former_names        jsonb NOT NULL DEFAULT '[]',
    district            text,
    district_source     text,
    side                text CHECK (side IN ('Avrupa', 'Anadolu')),
    address             text,
    address_source      text,
    location            geometry(Point, 4326),
    coordinates_source  text,
    website             text,
    website_status      text,
    status              mall_status NOT NULL DEFAULT 'unknown',
    status_confidence   text NOT NULL DEFAULT 'low' CHECK (status_confidence IN ('low', 'medium', 'high')),
    status_evidence     jsonb NOT NULL DEFAULT '[]',
    opening_year        integer,
    floors_above_ground integer,
    floors_below_ground integer,
    floors_source       text,
    data_grade          data_grade NOT NULL DEFAULT '?',
    grade_basis         text,
    grade_evidence      jsonb NOT NULL DEFAULT '[]',
    evidence            text CHECK (evidence IN ('corroborated', 'single_source', 'lead_only')),
    -- True only for the fictional Demo AVM used in development, demos and tests.
    -- A sample venue is never a "version" of a real mall and is always labelled in the UI.
    sample_data         boolean NOT NULL DEFAULT false,
    edge_cases          jsonb NOT NULL DEFAULT '[]',
    include_decision    text NOT NULL DEFAULT 'pending' CHECK (include_decision IN ('pending', 'include', 'exclude')),
    sources             jsonb NOT NULL DEFAULT '[]',
    review_flags        text[] NOT NULL DEFAULT '{}',
    last_verified       date,
    verified_by         uuid REFERENCES app_user (id),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    -- Every real mall states how well its existence is evidenced.
    CHECK (sample_data OR evidence IS NOT NULL)
);
CREATE INDEX mall_location_idx ON mall USING gist (location);
CREATE INDEX mall_district_idx ON mall (district);

-- ---------------------------------------------------------------------
-- Source vault: raw files are stored once, by checksum, and never changed
-- ---------------------------------------------------------------------
CREATE TABLE source_file (
    sha256        char(64) PRIMARY KEY,
    bytes         bigint NOT NULL,
    content_type  text,
    storage_key   text NOT NULL            -- object-storage key (bucket with object lock)
);

CREATE TABLE source_acquisition (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mall_id       text REFERENCES mall (id),
    source_id     text NOT NULL,           -- logical name, e.g. "official/kat-plani/zemin"
    url           text,                    -- NULL for uploads and surveys
    retrieved_at  timestamptz NOT NULL,
    sha256        char(64) REFERENCES source_file (sha256),
    http_status   integer,
    method        text NOT NULL,           -- http_get | partner_upload | field_survey | api
    kind          text NOT NULL,           -- cad_dwg | cad_dxf | ifc | imdf | floor_plan_pdf | floor_plan_image
                                           -- | floor_plan_svg | directory_html | osm | survey_photo | other
    license       text,
    terms_note    text,                    -- what the site's terms allow; who gave permission
    robots        jsonb,
    retained      boolean NOT NULL DEFAULT true,
    uploaded_by   uuid REFERENCES app_user (id),
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX source_acquisition_mall_idx ON source_acquisition (mall_id);

-- ---------------------------------------------------------------------
-- Dataset versions (draft → review → published), immutable once published
-- ---------------------------------------------------------------------
CREATE TYPE version_status AS ENUM ('draft', 'in_review', 'published', 'superseded', 'rejected');

CREATE TABLE dataset_version (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mall_id           text NOT NULL REFERENCES mall (id),
    version           text NOT NULL,                 -- e.g. "2026.11.3"
    status            version_status NOT NULL DEFAULT 'draft',
    parent_id         uuid REFERENCES dataset_version (id),
    changelog         text,
    validation_report jsonb,                         -- output of the validator
    blocking_errors   integer,
    created_by        uuid REFERENCES app_user (id),
    created_at        timestamptz NOT NULL DEFAULT now(),
    published_by      uuid REFERENCES app_user (id),
    published_at      timestamptz,
    UNIQUE (mall_id, version),
    -- A version with blocking errors cannot be published.
    CHECK (status <> 'published' OR blocking_errors = 0)
);
-- At most one published version per mall.
CREATE UNIQUE INDEX dataset_version_one_published ON dataset_version (mall_id) WHERE status = 'published';

-- Human sign-off per floor: a version is publishable only when every level has one.
CREATE TABLE level_sign_off (
    version_id   uuid NOT NULL REFERENCES dataset_version (id),
    level_id     uuid NOT NULL,
    reviewer_id  uuid NOT NULL REFERENCES app_user (id),
    signed_at    timestamptz NOT NULL DEFAULT now(),
    kind         text NOT NULL CHECK (kind IN ('desk_review', 'field_check')),
    note         text,
    PRIMARY KEY (version_id, level_id, kind)
);

-- ---------------------------------------------------------------------
-- IMDF features
-- ---------------------------------------------------------------------
CREATE TYPE imdf_feature_type AS ENUM (
    'address', 'amenity', 'anchor', 'building', 'detail', 'fixture', 'footprint', 'geofence',
    'kiosk', 'level', 'occupant', 'opening', 'relationship', 'section', 'unit', 'venue'
);

CREATE TABLE imdf_feature (
    version_id    uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    feature_id    uuid NOT NULL,
    feature_type  imdf_feature_type NOT NULL,
    geom          geometry(Geometry, 4326),
    properties    jsonb NOT NULL,
    -- Denormalised for fast per-floor queries and tile generation.
    level_id      uuid,
    category      text,
    PRIMARY KEY (version_id, feature_id),
    -- Unlocated feature types have no geometry; located ones must have a valid one.
    CHECK (
        (feature_type IN ('address', 'building', 'occupant') AND geom IS NULL)
        OR feature_type = 'relationship'
        OR (geom IS NOT NULL AND ST_IsValid(geom))
    ),
    CHECK (
        feature_type NOT IN ('venue', 'footprint', 'level', 'unit', 'fixture', 'kiosk', 'section', 'geofence')
        OR GeometryType(geom) IN ('POLYGON', 'MULTIPOLYGON')
    ),
    CHECK (feature_type NOT IN ('amenity', 'anchor') OR GeometryType(geom) = 'POINT'),
    CHECK (feature_type <> 'opening' OR GeometryType(geom) = 'LINESTRING'),
    -- IMDF shopping-centre guidance: emergency exits and service doors are not captured.
    CHECK (feature_type <> 'opening' OR category NOT IN ('emergencyexit', 'service'))
);
CREATE INDEX imdf_feature_geom_idx ON imdf_feature USING gist (geom);
CREATE INDEX imdf_feature_type_idx ON imdf_feature (version_id, feature_type);
CREATE INDEX imdf_feature_level_idx ON imdf_feature (version_id, level_id);

-- ---------------------------------------------------------------------
-- Sidecars keyed by feature id
-- ---------------------------------------------------------------------
-- Provenance: required for every feature (the validator blocks publication otherwise).
CREATE TABLE feature_provenance (
    version_id      uuid NOT NULL,
    feature_id      uuid NOT NULL,
    source          text NOT NULL,          -- what it was taken from
    acquisition_id  uuid REFERENCES source_acquisition (id),
    source_url      text,
    retrieved       date,
    method          text NOT NULL CHECK (method IN (
                        'official_cad', 'official_bim', 'official_imdf', 'traced_from_official_plan',
                        'openstreetmap', 'field_survey', 'partner_update', 'synthetic_sample')),
    verifier_id     uuid REFERENCES app_user (id),
    confidence      text NOT NULL CHECK (confidence IN ('high', 'medium', 'low', 'not_applicable')),
    last_verified   date,
    note            text,
    PRIMARY KEY (version_id, feature_id),
    FOREIGN KEY (version_id, feature_id) REFERENCES imdf_feature (version_id, feature_id) ON DELETE CASCADE
);

-- Levels: the mall's own floor label, exactly as used on site, plus plan status.
-- A level can exist here without an IMDF level feature: its plan is not digitised yet.
CREATE TABLE level_ext (
    version_id   uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    ordinal      integer NOT NULL,
    level_id     uuid,                       -- NULL while plan_status = 'in_progress'
    label        text NOT NULL,              -- "-2 Otopark", "Alt Zemin", "Zemin Kat", "1. Kat", "Mezanin", "Teras"
    label_en     text,
    short_label  text NOT NULL,
    plan_status  text NOT NULL CHECK (plan_status IN ('published', 'in_progress')),
    PRIMARY KEY (version_id, ordinal)
);

CREATE TABLE unit_ext (
    version_id    uuid NOT NULL,
    feature_id    uuid NOT NULL,
    unit_number   text,                      -- the mall's own number, e.g. "Z-12"
    parking_zone  text,                      -- e.g. "P2 – B"
    source_area_m2 numeric,                  -- area stated by the source, to compare with the digitised area (±5 %)
    PRIMARY KEY (version_id, feature_id),
    FOREIGN KEY (version_id, feature_id) REFERENCES imdf_feature (version_id, feature_id) ON DELETE CASCADE
);

-- What the digitised building outline is checked against (brief, Rule #1:
-- "aligned to an authoritative footprint … with ≤ 2 m deviation"): an official
-- site plan, cadastral or municipal data, or a checked OpenStreetMap footprint.
CREATE TABLE reference_footprint (
    version_id uuid PRIMARY KEY REFERENCES dataset_version (id) ON DELETE CASCADE,
    geom       geometry(Geometry, 4326) NOT NULL,
    source     text NOT NULL,
    method     text NOT NULL CHECK (method IN (
                   'official_cad', 'official_bim', 'official_imdf', 'traced_from_official_plan',
                   'openstreetmap', 'field_survey', 'partner_update', 'synthetic_sample')),
    retrieved  date,
    note       text,
    CHECK (GeometryType(geom) IN ('POLYGON', 'MULTIPOLYGON'))
);

CREATE TABLE opening_ext (
    version_id   uuid NOT NULL,
    feature_id   uuid NOT NULL,
    gate_label   text,                       -- "Kapı 3"
    opens_to     text,                       -- street or side it opens to
    side         text,
    hours        text,                       -- only if different from the mall's
    transit      text,                       -- metro | marmaray | metrobus | bus
    exterior     boolean NOT NULL DEFAULT false,
    PRIMARY KEY (version_id, feature_id),
    FOREIGN KEY (version_id, feature_id) REFERENCES imdf_feature (version_id, feature_id) ON DELETE CASCADE
);

-- Emergency exits the mall itself publishes (the brief: "show only if the
-- mall publishes them, and never use them in normal routing").
--
-- They are deliberately NOT IMDF features. imdf_feature refuses an opening of
-- category 'emergencyexit', and the walking network is built from openings
-- only, so an exit kept here can never become a door of the network. A row is
-- a point to draw and to list, and nothing else. It is never exported to an
-- IMDF archive, and it carries its own provenance, because feature_provenance
-- is for IMDF features.
CREATE TABLE published_emergency_exit (
    version_id     uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    exit_id        uuid NOT NULL,
    level_ordinal  integer NOT NULL,
    geom           geometry(Point, 4326) NOT NULL,
    label          text,                     -- as posted, e.g. "Acil Çıkış 3"
    label_en       text,                     -- only if the mall posts one
    -- Where the mall publishes it (an evacuation plan, a floor plan, a sign
    -- photographed on site). Without it the exit may not be shown.
    published_in   text NOT NULL CHECK (btrim(published_in) <> ''),
    source         text NOT NULL,
    method         text NOT NULL CHECK (method IN (
                       'official_cad', 'official_bim', 'official_imdf', 'traced_from_official_plan',
                       'openstreetmap', 'field_survey', 'partner_update', 'synthetic_sample')),
    retrieved      date,
    last_verified  date,
    note           text,
    PRIMARY KEY (version_id, exit_id),
    FOREIGN KEY (version_id, level_ordinal) REFERENCES level_ext (version_id, ordinal)
);

-- Vertical and same-level connectors. An escalator whose direction is not
-- known has direction = 'unknown' and relationship_id NULL: no IMDF
-- relationship exists, so nothing can route over it.
CREATE TABLE connector (
    version_id       uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    key              text NOT NULL,
    kind             text NOT NULL CHECK (kind IN ('elevator', 'escalator', 'stairs', 'movingwalkway', 'ramp', 'steps')),
    name             text,
    unit_ids         jsonb NOT NULL,          -- {"<ordinal>": "<unit feature id>"}
    opening_ids      jsonb NOT NULL,
    direction        text NOT NULL CHECK (direction IN ('up', 'down', 'both', 'unknown')),
    from_ordinal     integer,
    to_ordinal       integer,
    levels_served    integer[],
    wheelchair       boolean,
    car_park_access  boolean,
    public           boolean NOT NULL DEFAULT true,   -- service and freight lifts are not mapped unless public
    relationship_id  uuid,
    needs_field_check text,
    PRIMARY KEY (version_id, key),
    CHECK (direction <> 'unknown' OR relationship_id IS NULL)
);

-- ---------------------------------------------------------------------
-- Publication rules
-- ---------------------------------------------------------------------
-- A version can be published only when
--   * the validator has run and found no blocking errors,
--   * it has at least one digitised level,
--   * every feature has a provenance record,
--   * every digitised level has a human desk review,
--   * synthetic features exist only in a venue flagged as sample data, and
--     a sample venue contains nothing else.
-- The application checks these too; the database is the last line of defence.
CREATE FUNCTION enforce_publication_rules() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    n integer;
    is_sample boolean;
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status IN ('published', 'superseded') THEN
        -- A published version only ever moves on to "superseded"; a rollback
        -- re-publishes a superseded version. Its content never changes.
        IF NOT ((OLD.status = 'published' AND NEW.status IN ('published', 'superseded'))
             OR (OLD.status = 'superseded' AND NEW.status IN ('superseded', 'published'))) THEN
            RAISE EXCEPTION 'version % is % and cannot become %', OLD.id, OLD.status, NEW.status;
        END IF;
        IF NEW.mall_id <> OLD.mall_id OR NEW.version <> OLD.version
           OR NEW.validation_report IS DISTINCT FROM OLD.validation_report
           OR NEW.blocking_errors IS DISTINCT FROM OLD.blocking_errors THEN
            RAISE EXCEPTION 'version % has been published and is immutable', OLD.id;
        END IF;
    END IF;

    IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
        IF NEW.validation_report IS NULL OR NEW.blocking_errors IS NULL THEN
            RAISE EXCEPTION 'version % has no validation report', NEW.id;
        END IF;

        -- A mall whose plan is not digitised has no published version at all:
        -- it is listed as "floor plan in progress", not published empty.
        SELECT count(*) INTO n FROM level_ext l WHERE l.version_id = NEW.id AND l.plan_status = 'published';
        IF n = 0 THEN
            RAISE EXCEPTION 'version % has no digitised level to publish', NEW.id;
        END IF;

        SELECT count(*) INTO n
        FROM imdf_feature f
        LEFT JOIN feature_provenance p ON p.version_id = f.version_id AND p.feature_id = f.feature_id
        WHERE f.version_id = NEW.id AND p.feature_id IS NULL;
        IF n > 0 THEN
            RAISE EXCEPTION 'version %: % feature(s) without provenance', NEW.id, n;
        END IF;

        SELECT count(*) INTO n
        FROM level_ext l
        WHERE l.version_id = NEW.id AND l.plan_status = 'published'
          AND NOT EXISTS (SELECT 1 FROM level_sign_off s
                          WHERE s.version_id = l.version_id AND s.level_id = l.level_id AND s.kind = 'desk_review');
        IF n > 0 THEN
            RAISE EXCEPTION 'version %: % level(s) without a reviewer sign-off', NEW.id, n;
        END IF;

        SELECT sample_data INTO is_sample FROM mall WHERE id = NEW.mall_id;
        SELECT count(*) INTO n FROM feature_provenance p
        WHERE p.version_id = NEW.id AND (p.method = 'synthetic_sample') <> is_sample;
        IF n > 0 THEN
            RAISE EXCEPTION 'version %: % feature(s) mix sample and real data', NEW.id, n;
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER dataset_version_publication_rules
    BEFORE INSERT OR UPDATE ON dataset_version
    FOR EACH ROW EXECUTE FUNCTION enforce_publication_rules();

-- A version that has been published is history: it is kept for diff and rollback.
CREATE FUNCTION forbid_delete_of_published_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.status IN ('published', 'superseded') THEN
        RAISE EXCEPTION 'version % has been published and cannot be deleted', OLD.id;
    END IF;
    RETURN OLD;
END $$;

CREATE TRIGGER dataset_version_keep_history
    BEFORE DELETE ON dataset_version
    FOR EACH ROW EXECUTE FUNCTION forbid_delete_of_published_version();

-- Once a version leaves "draft", its features and sidecars are frozen.
CREATE FUNCTION forbid_edit_outside_draft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v uuid;
    s version_status;
BEGIN
    IF TG_OP = 'DELETE' THEN v := OLD.version_id; ELSE v := NEW.version_id; END IF;
    SELECT status INTO s FROM dataset_version WHERE id = v;
    IF s IS NOT NULL AND s <> 'draft' THEN
        RAISE EXCEPTION '% of version % is frozen (status %): create a new draft version instead', TG_TABLE_NAME, v, s;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER imdf_feature_frozen BEFORE INSERT OR UPDATE OR DELETE ON imdf_feature
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER feature_provenance_frozen BEFORE INSERT OR UPDATE OR DELETE ON feature_provenance
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER level_ext_frozen BEFORE INSERT OR UPDATE OR DELETE ON level_ext
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER unit_ext_frozen BEFORE INSERT OR UPDATE OR DELETE ON unit_ext
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER reference_footprint_frozen BEFORE INSERT OR UPDATE OR DELETE ON reference_footprint
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER opening_ext_frozen BEFORE INSERT OR UPDATE OR DELETE ON opening_ext
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER connector_frozen BEFORE INSERT OR UPDATE OR DELETE ON connector
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();
CREATE TRIGGER published_emergency_exit_frozen BEFORE INSERT OR UPDATE OR DELETE ON published_emergency_exit
    FOR EACH ROW EXECUTE FUNCTION forbid_edit_outside_draft();

-- ---------------------------------------------------------------------
-- Georeferencing
-- ---------------------------------------------------------------------
CREATE TABLE georeference (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id      uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    ordinal         integer NOT NULL,
    acquisition_id  uuid NOT NULL REFERENCES source_acquisition (id),
    footprint_source text NOT NULL,            -- what the plan was aligned to
    transform       text NOT NULL,             -- similarity | affine | projective
    parameters      jsonb NOT NULL,
    rms_error_m     numeric NOT NULL,
    created_by      uuid REFERENCES app_user (id),
    created_at      timestamptz NOT NULL DEFAULT now(),
    -- Pipeline rule: reject anything above 1 m.
    CHECK (rms_error_m <= 1.0)
);

CREATE TABLE control_point (
    georeference_id uuid NOT NULL REFERENCES georeference (id) ON DELETE CASCADE,
    n               integer NOT NULL,
    label           text,                      -- "NW corner", "column C4", "lift core A"
    structural_key  text,                      -- same key on every floor, so floors stack
    source_xy       double precision[2] NOT NULL,
    target          geometry(Point, 4326) NOT NULL,
    residual_m      numeric NOT NULL,
    PRIMARY KEY (georeference_id, n)
);

-- ---------------------------------------------------------------------
-- Directory reconciliation
-- ---------------------------------------------------------------------
CREATE TABLE directory_entry (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mall_id         text NOT NULL REFERENCES mall (id),
    acquisition_id  uuid NOT NULL REFERENCES source_acquisition (id),
    name            text NOT NULL,             -- exactly as the mall writes it; never translated or altered
    name_key        text NOT NULL,             -- Turkish-aware comparison key
    floor_label     text,
    unit_number     text,
    category_text   text,
    hours           text,
    phone           text,
    website         text,
    seen_at         timestamptz NOT NULL,
    gone_at         timestamptz                -- set when a later crawl no longer lists it
);
CREATE INDEX directory_entry_mall_idx ON directory_entry (mall_id, name_key);

CREATE TABLE directory_match (
    version_id   uuid NOT NULL REFERENCES dataset_version (id) ON DELETE CASCADE,
    entry_id     uuid NOT NULL REFERENCES directory_entry (id),
    unit_id      uuid,                         -- NULL = unmatched
    state        text NOT NULL CHECK (state IN ('matched', 'unmatched_entry', 'conflict', 'ignored')),
    matched_by   text,                         -- "floor + unit number", "reviewer"
    reviewer_id  uuid REFERENCES app_user (id),
    note         text,
    PRIMARY KEY (version_id, entry_id)
);

-- ---------------------------------------------------------------------
-- Field surveys and user reports
-- ---------------------------------------------------------------------
CREATE TABLE field_survey (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mall_id      text NOT NULL REFERENCES mall (id),
    version_id   uuid REFERENCES dataset_version (id),
    surveyor_id  uuid NOT NULL REFERENCES app_user (id),
    visited_on   date NOT NULL,
    checklist    jsonb NOT NULL,               -- item → pass | fail | not_applicable, with notes
    signed_off   boolean NOT NULL DEFAULT false
);

CREATE TABLE survey_observation (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    survey_id     uuid NOT NULL REFERENCES field_survey (id) ON DELETE CASCADE,
    feature_id    uuid,
    ordinal       integer,
    location      geometry(Point, 4326),
    kind          text NOT NULL,               -- escalator_direction | restroom_door | gate_name | tenant | correction | photo
    value         jsonb,
    photo_sha256  char(64) REFERENCES source_file (sha256),
    note          text
);

-- User reports are leads for verification. Nothing here is ever published automatically.
CREATE TABLE user_report (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    mall_id      text NOT NULL REFERENCES mall (id),
    feature_id   uuid,
    kind         text NOT NULL CHECK (kind IN ('moved', 'closed', 'wrong_facility', 'other')),
    note         text,
    photo_sha256 char(64) REFERENCES source_file (sha256),
    created_at   timestamptz NOT NULL DEFAULT now(),
    state        text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'confirmed', 'rejected', 'duplicate')),
    handled_by   uuid REFERENCES app_user (id),
    handled_at   timestamptz
    -- No account, device or location data is stored with a report (KVKK: data minimisation).
);

-- ---------------------------------------------------------------------
-- Convenience views
-- ---------------------------------------------------------------------
CREATE VIEW published_unit AS
SELECT f.version_id, v.mall_id, f.feature_id, f.level_id, f.category, f.properties, f.geom,
       u.unit_number, u.parking_zone
FROM imdf_feature f
JOIN dataset_version v ON v.id = f.version_id AND v.status = 'published'
LEFT JOIN unit_ext u ON u.version_id = f.version_id AND u.feature_id = f.feature_id
WHERE f.feature_type = 'unit';

CREATE VIEW mall_coverage AS
SELECT m.id AS mall_id, m.name, m.district, m.data_grade, m.last_verified,
       v.version AS published_version, v.published_at,
       (SELECT count(*) FROM level_ext l WHERE l.version_id = v.id AND l.plan_status = 'published') AS floors_published,
       (SELECT count(*) FROM level_ext l WHERE l.version_id = v.id AND l.plan_status = 'in_progress') AS floors_in_progress,
       (SELECT count(*) FROM imdf_feature f WHERE f.version_id = v.id) AS features,
       (SELECT count(*) FROM feature_provenance p WHERE p.version_id = v.id AND p.last_verified IS NOT NULL) AS features_verified
FROM mall m
LEFT JOIN dataset_version v ON v.mall_id = m.id AND v.status = 'published'
WHERE NOT m.sample_data;
