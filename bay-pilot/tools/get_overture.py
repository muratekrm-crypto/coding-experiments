import common, duckdb, sys, time
what=sys.argv[1]
con=duckdb.connect()
con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET preserve_insertion_order=false; SET threads=4;")
R="s3://overturemaps-us-west-2/release/2026-11-18.0"
bb=(-122.72,37.46,-122.02,38.03)
box=f"bbox.xmin BETWEEN {bb[0]} AND {bb[2]} AND bbox.ymin BETWEEN {bb[1]} AND {bb[3]}"
boxi=f"bbox.xmax>{bb[0]} AND bbox.xmin<{bb[2]} AND bbox.ymax>{bb[1]} AND bbox.ymin<{bb[3]}"
Q={
 'building': f"SELECT id, height, num_floors, min_height, subtype, class, roof_shape, roof_height, facade_color, roof_color, facade_material, names.primary AS name, has_parts, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=buildings/type=building/*') WHERE {box}",
 'building_part': f"SELECT id, building_id, height, min_height, num_floors, roof_shape, roof_height, facade_color, roof_color, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=buildings/type=building_part/*') WHERE {box}",
 'segment': f"SELECT id, subtype, class, subclass, names.primary AS name, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=transportation/type=segment/*') WHERE {box}",
 'water': f"SELECT id, subtype, class, names.primary AS name, is_salt, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=base/type=water/*') WHERE {boxi}",
 'infrastructure': f"SELECT id, subtype, class, height, names.primary AS name, source_tags, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=base/type=infrastructure/*') WHERE {box}",
 'land_use': f"SELECT id, subtype, class, names.primary AS name, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=base/type=land_use/*') WHERE {box}",
}
t=time.time()
con.execute(f"COPY ({Q[what]}) TO 'raw/ov_{what}.parquet' (FORMAT parquet, COMPRESSION zstd)")
n=con.execute(f"SELECT count(*) FROM 'raw/ov_{what}.parquet'").fetchone()
print(what,n,round(time.time()-t),'s',flush=True)
