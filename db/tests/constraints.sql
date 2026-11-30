-- Exercises the schema's safeguards against the loaded Demo AVM dataset.
--
--   psql -v ON_ERROR_STOP=1 -f db/schema.sql -f <load.sql> -f db/tests/constraints.sql
--
-- Each block attempts something the schema must refuse and fails loudly if the
-- database lets it through. Everything runs in one transaction that is rolled
-- back, so the test leaves the database as it found it.

\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.must_fail(statement text, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    BEGIN
        EXECUTE statement;
    EXCEPTION WHEN others THEN
        RAISE NOTICE 'ok   refused: % (%)', label, SQLERRM;
        RETURN;
    END;
    RAISE EXCEPTION 'FAIL the database accepted: %', label;
END $$;

CREATE FUNCTION pg_temp.must_be(actual bigint, expected bigint, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF actual IS DISTINCT FROM expected THEN
        RAISE EXCEPTION 'FAIL %: expected %, got %', label, expected, actual;
    END IF;
    RAISE NOTICE 'ok   %: %', label, actual;
END $$;

-- The loaded sample dataset ------------------------------------------------
SELECT id AS vid FROM dataset_version WHERE mall_id = 'demo-avm' \gset

SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature WHERE version_id = :'vid' AND feature_type = 'unit'), 177, 'units loaded');
SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature f WHERE version_id = :'vid'
                        AND NOT EXISTS (SELECT 1 FROM feature_provenance p
                                        WHERE p.version_id = f.version_id AND p.feature_id = f.feature_id)), 0,
                       'features without provenance');
SELECT pg_temp.must_be((SELECT count(*) FROM level_ext WHERE version_id = :'vid' AND plan_status = 'in_progress' AND level_id IS NULL), 1,
                       'floors listed without a plan');
SELECT pg_temp.must_be((SELECT count(*) FROM connector WHERE version_id = :'vid' AND direction = 'unknown' AND relationship_id IS NULL), 1,
                       'escalators of unknown direction, without a relationship');
-- PostGIS agrees with the validator: no two units of a level overlap by more than 0.05 m².
SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature a JOIN imdf_feature b
                          ON a.version_id = b.version_id AND a.level_id = b.level_id AND a.feature_id < b.feature_id
                         AND a.feature_type = 'unit' AND b.feature_type = 'unit' AND ST_Intersects(a.geom, b.geom)
                        WHERE a.version_id = :'vid'
                          AND ST_Area(ST_Intersection(a.geom, b.geom)::geography) > 0.05), 0,
                       'overlapping units (PostGIS)');
-- … and every unit lies inside its level outline.
SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature u JOIN imdf_feature l
                          ON l.version_id = u.version_id AND l.feature_id = u.level_id AND l.feature_type = 'level'
                        WHERE u.version_id = :'vid' AND u.feature_type = 'unit'
                          AND ST_Area(ST_Difference(u.geom, l.geom)::geography) > 0.05), 0,
                       'units outside their level (PostGIS)');
-- … and no unit's area differs by more than 5 % from the area its source lists.
SELECT pg_temp.must_be((SELECT count(*) FROM unit_ext x WHERE x.version_id = :'vid' AND x.source_area_m2 IS NOT NULL), 72,
                       'units with a listed area');
SELECT pg_temp.must_be((SELECT count(*) FROM unit_ext x JOIN imdf_feature u
                          ON u.version_id = x.version_id AND u.feature_id = x.feature_id
                        WHERE x.version_id = :'vid' AND x.source_area_m2 IS NOT NULL
                          AND abs(ST_Area(u.geom::geography) - x.source_area_m2) > 0.05 * x.source_area_m2), 0,
                       'units more than 5 % off their listed area (PostGIS)');
-- … and the ground footprint is within 2 m of the reference footprint (metres, UTM 35N).
SELECT pg_temp.must_be((SELECT count(*) FROM reference_footprint r JOIN imdf_feature f
                          ON f.version_id = r.version_id AND f.feature_type = 'footprint' AND f.category = 'ground'
                        WHERE r.version_id = :'vid'
                          AND ST_HausdorffDistance(ST_Boundary(ST_Transform(f.geom, 32635)),
                                                   ST_Boundary(ST_Transform(r.geom, 32635)), 0.01) <= 2.0), 1,
                       'ground footprint within 2 m of the reference (PostGIS)');
-- Published emergency exits: loaded, on a level that exists, and none of them an IMDF feature.
SELECT pg_temp.must_be((SELECT count(*) FROM published_emergency_exit WHERE version_id = :'vid'), 2, 'published emergency exits loaded');
SELECT pg_temp.must_be((SELECT count(*) FROM published_emergency_exit e JOIN imdf_feature f
                          ON f.version_id = e.version_id AND f.feature_id = e.exit_id), 0,
                       'emergency exits that are also IMDF features');
SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature WHERE version_id = :'vid' AND feature_type = 'opening'
                          AND category IN ('emergencyexit', 'service')), 0, 'emergency or service openings');
-- … and no opening on the same floor stands within half a metre of one (it would give the exit a door
-- in the network). The sample exits are directly above Kapı 3, which is on another floor and does not count.
SELECT pg_temp.must_be((SELECT count(*) FROM published_emergency_exit e
                          JOIN level_ext l ON l.version_id = e.version_id AND l.ordinal = e.level_ordinal
                          JOIN imdf_feature f ON f.version_id = e.version_id AND f.feature_type = 'opening'
                                             AND f.level_id = l.level_id
                        WHERE e.version_id = :'vid'
                          AND ST_DWithin(ST_Transform(f.geom, 32635), ST_Transform(e.geom, 32635), 0.5)), 0,
                       'openings standing at an emergency exit on its floor (PostGIS)');
-- The sample venue is not counted as a mall.
SELECT pg_temp.must_be((SELECT count(*) FROM mall_coverage WHERE mall_id = 'demo-avm'), 0, 'sample venue in mall coverage');

-- Geometry and vocabulary ---------------------------------------------------
SELECT pg_temp.must_fail(format($q$INSERT INTO imdf_feature (version_id, feature_id, feature_type, geom, properties)
    VALUES (%L, gen_random_uuid(), 'unit', ST_SetSRID(ST_MakePoint(28.9, 40.8), 4326), '{}')$q$, :'vid'),
    'a unit that is not a polygon');
SELECT pg_temp.must_fail(format($q$INSERT INTO imdf_feature (version_id, feature_id, feature_type, geom, properties)
    VALUES (%L, gen_random_uuid(), 'unit', ST_GeomFromText('POLYGON((0 0, 1 1, 1 0, 0 1, 0 0))', 4326), '{}')$q$, :'vid'),
    'a self-intersecting polygon');
SELECT pg_temp.must_fail(format($q$INSERT INTO imdf_feature (version_id, feature_id, feature_type, geom, properties)
    VALUES (%L, gen_random_uuid(), 'unit', NULL, '{}')$q$, :'vid'),
    'a unit without geometry');
SELECT pg_temp.must_fail(format($q$INSERT INTO imdf_feature (version_id, feature_id, feature_type, geom, properties, category)
    VALUES (%L, gen_random_uuid(), 'opening', ST_GeomFromText('LINESTRING(28.9 40.8, 28.9001 40.8)', 4326), '{}', 'emergencyexit')$q$, :'vid'),
    'an emergency exit captured as an IMDF opening');
SELECT pg_temp.must_fail(format($q$INSERT INTO published_emergency_exit (version_id, exit_id, level_ordinal, geom, published_in, source, method)
    VALUES (%L, gen_random_uuid(), 1, ST_SetSRID(ST_MakePoint(28.9, 40.8), 4326), '  ', 'test', 'synthetic_sample')$q$, :'vid'),
    'an emergency exit that does not say where the mall publishes it');
SELECT pg_temp.must_fail(format($q$INSERT INTO published_emergency_exit (version_id, exit_id, level_ordinal, geom, published_in, source, method)
    VALUES (%L, gen_random_uuid(), 99, ST_SetSRID(ST_MakePoint(28.9, 40.8), 4326), 'evacuation plan', 'test', 'synthetic_sample')$q$, :'vid'),
    'an emergency exit on a floor the venue does not have');
SELECT pg_temp.must_fail(format($q$INSERT INTO published_emergency_exit (version_id, exit_id, level_ordinal, geom, published_in, source, method)
    VALUES (%L, gen_random_uuid(), 1, ST_GeomFromText('LINESTRING(28.9 40.8, 28.9001 40.8)', 4326), 'evacuation plan', 'test', 'synthetic_sample')$q$, :'vid'),
    'an emergency exit drawn as a door line instead of a point');
SELECT pg_temp.must_fail(format($q$UPDATE feature_provenance SET method = 'approximated'
    WHERE version_id = %L AND feature_id = (SELECT feature_id FROM feature_provenance WHERE version_id = %L LIMIT 1)$q$, :'vid', :'vid'),
    'a provenance method outside the vocabulary');
SELECT pg_temp.must_fail(format($q$UPDATE connector SET relationship_id = gen_random_uuid()
    WHERE version_id = %L AND direction = 'unknown'$q$, :'vid'),
    'a routing relationship on an escalator of unknown direction');
SELECT pg_temp.must_fail($q$INSERT INTO mall (id, name) VALUES ('gercek-avm', 'Gerçek AVM')$q$,
    'a real mall without an evidence tier');

-- Georeferencing: more than 1 m RMS is rejected ------------------------------
INSERT INTO source_acquisition (id, source_id, retrieved_at, method, kind)
    VALUES ('00000000-0000-4000-8000-000000000001', 'test/plan', now(), 'partner_upload', 'floor_plan_pdf');
SELECT pg_temp.must_fail(format($q$INSERT INTO georeference (version_id, ordinal, acquisition_id, footprint_source, transform, parameters, rms_error_m)
    VALUES (%L, 0, '00000000-0000-4000-8000-000000000001', 'test', 'affine', '{}', 1.2)$q$, :'vid'),
    'a georeference with 1.2 m RMS error');

-- Publication -----------------------------------------------------------------
INSERT INTO app_user (id, email, display_name, role)
    VALUES ('00000000-0000-4000-8000-0000000000aa', 'reviewer@example.org', 'Test Reviewer', 'reviewer');

SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'vid'),
    'publishing before any floor is signed off');

-- Sign off every digitised floor but one.
INSERT INTO level_sign_off (version_id, level_id, reviewer_id, kind)
    SELECT version_id, level_id, '00000000-0000-4000-8000-0000000000aa', 'desk_review'
    FROM level_ext WHERE version_id = :'vid' AND plan_status = 'published' AND ordinal <> 2;
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'vid'),
    'publishing with one floor not signed off');
INSERT INTO level_sign_off (version_id, level_id, reviewer_id, kind)
    SELECT version_id, level_id, '00000000-0000-4000-8000-0000000000aa', 'desk_review'
    FROM level_ext WHERE version_id = :'vid' AND ordinal = 2;

-- Blocking errors block publication.
UPDATE dataset_version SET blocking_errors = 3 WHERE id = :'vid';
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'vid'),
    'publishing with blocking validation errors');
UPDATE dataset_version SET blocking_errors = 0 WHERE id = :'vid';

-- A feature without provenance blocks publication.
CREATE TEMP TABLE held AS SELECT * FROM feature_provenance WHERE version_id = :'vid' LIMIT 1;
DELETE FROM feature_provenance p USING held h WHERE p.version_id = h.version_id AND p.feature_id = h.feature_id;
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'vid'),
    'publishing with a feature that has no provenance');
INSERT INTO feature_provenance SELECT * FROM held;

-- Sample data cannot be passed off as a real mall, and the reverse.
UPDATE mall SET sample_data = false, evidence = 'single_source' WHERE id = 'demo-avm';
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'vid'),
    'publishing synthetic features under a mall not flagged as sample data');
UPDATE mall SET sample_data = true, evidence = NULL WHERE id = 'demo-avm';

-- With everything in place the version can be published …
UPDATE dataset_version SET status = 'published', published_at = now(),
       published_by = '00000000-0000-4000-8000-0000000000aa' WHERE id = :'vid';
SELECT pg_temp.must_be((SELECT count(*) FROM published_unit WHERE mall_id = 'demo-avm'), 177, 'published units');

-- … and from then on it is frozen.
SELECT pg_temp.must_fail(format($q$UPDATE imdf_feature SET category = 'room' WHERE version_id = %L AND feature_type = 'unit'$q$, :'vid'),
    'editing a feature of a published version');
SELECT pg_temp.must_fail(format($q$DELETE FROM feature_provenance WHERE version_id = %L$q$, :'vid'),
    'deleting provenance of a published version');
SELECT pg_temp.must_fail(format($q$UPDATE connector SET direction = 'up' WHERE version_id = %L AND direction = 'unknown'$q$, :'vid'),
    'changing an escalator direction in a published version');
SELECT pg_temp.must_fail(format($q$UPDATE reference_footprint SET geom = ST_Translate(geom, 0.001, 0) WHERE version_id = %L$q$, :'vid'),
    'moving the reference footprint of a published version');
SELECT pg_temp.must_fail(format($q$UPDATE unit_ext SET source_area_m2 = source_area_m2 * 2 WHERE version_id = %L$q$, :'vid'),
    'changing a listed area in a published version');
SELECT pg_temp.must_fail(format($q$UPDATE published_emergency_exit SET geom = ST_Translate(geom, 0.001, 0) WHERE version_id = %L$q$, :'vid'),
    'moving an emergency exit in a published version');
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'draft' WHERE id = %L$q$, :'vid'),
    'moving a published version back to draft');
SELECT pg_temp.must_fail(format($q$DELETE FROM dataset_version WHERE id = %L$q$, :'vid'),
    'deleting a published version');

-- An empty version cannot be published.
INSERT INTO dataset_version (id, mall_id, version, status, validation_report, blocking_errors)
    VALUES ('00000000-0000-4000-8000-0000000000b1', 'demo-avm', 'demo-empty', 'draft', '{}', 0);
SELECT pg_temp.must_fail($q$UPDATE dataset_version SET status = 'published' WHERE id = '00000000-0000-4000-8000-0000000000b1'$q$,
    'publishing a version with no digitised level');

-- A change is a new draft that starts as a copy of the published version.
\set next '00000000-0000-4000-8000-0000000000b2'
INSERT INTO dataset_version (id, mall_id, version, status, parent_id, validation_report, blocking_errors)
    SELECT :'next', mall_id, 'demo-0.1.1', 'draft', id, validation_report, blocking_errors FROM dataset_version WHERE id = :'vid';
INSERT INTO imdf_feature (version_id, feature_id, feature_type, geom, properties, level_id, category)
    SELECT :'next', feature_id, feature_type, geom, properties, level_id, category FROM imdf_feature WHERE version_id = :'vid';
INSERT INTO feature_provenance (version_id, feature_id, source, acquisition_id, source_url, retrieved, method, verifier_id, confidence, last_verified, note)
    SELECT :'next', feature_id, source, acquisition_id, source_url, retrieved, method, verifier_id, confidence, last_verified, note
    FROM feature_provenance WHERE version_id = :'vid';
INSERT INTO level_ext (version_id, ordinal, level_id, label, label_en, short_label, plan_status)
    SELECT :'next', ordinal, level_id, label, label_en, short_label, plan_status FROM level_ext WHERE version_id = :'vid';
INSERT INTO level_sign_off (version_id, level_id, reviewer_id, kind)
    SELECT :'next', level_id, reviewer_id, kind FROM level_sign_off WHERE version_id = :'vid';

-- A tenant changes in the draft; the diff between the two versions is exactly that feature.
UPDATE imdf_feature SET properties = jsonb_set(properties, '{name,tr}', '"Yeni Kiracı Demo"')
    WHERE version_id = :'next'
      AND feature_id = (SELECT feature_id FROM imdf_feature WHERE version_id = :'next' AND feature_type = 'occupant' ORDER BY feature_id LIMIT 1);
SELECT pg_temp.must_be((SELECT count(*) FROM imdf_feature a JOIN imdf_feature b ON b.feature_id = a.feature_id
                        WHERE a.version_id = :'vid' AND b.version_id = :'next'
                          AND (a.properties <> b.properties OR ST_AsEWKB(a.geom) IS DISTINCT FROM ST_AsEWKB(b.geom))), 1,
                       'features changed between two versions');

-- Two published versions of one mall are refused; superseding the first makes room.
SELECT pg_temp.must_fail(format($q$UPDATE dataset_version SET status = 'published' WHERE id = %L$q$, :'next'),
    'two published versions of one mall');
UPDATE dataset_version SET status = 'superseded' WHERE id = :'vid';
UPDATE dataset_version SET status = 'published' WHERE id = :'next';
SELECT pg_temp.must_be((SELECT count(*) FROM published_unit WHERE mall_id = 'demo-avm'), 177, 'units in the new version');

-- Rollback: the new version steps down and its parent is published again, unchanged.
UPDATE dataset_version SET status = 'superseded' WHERE id = :'next';
UPDATE dataset_version SET status = 'published' WHERE id = :'vid';
SELECT pg_temp.must_be((SELECT count(*) FROM published_unit p JOIN dataset_version v ON v.id = p.version_id
                        WHERE v.version = 'demo-0.1.0'), 177, 'units after rollback');

ROLLBACK;
\echo constraints.sql: all checks passed
