import common, duckdb
con=duckdb.connect()
con.execute("LOAD httpfs; LOAD spatial; SET s3_region='us-west-2'; SET threads=6;")
R="s3://overturemaps-us-west-2/release/2026-11-18.0"
b=(-122.71,37.47,-122.02,38.01)
con.execute(f"""COPY (SELECT id,class,subclass,names.primary AS name, road_flags, level_rules, access_restrictions, subtype, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=transportation/type=segment/*')
 WHERE bbox.xmax>{b[0]} AND bbox.xmin<{b[2]} AND bbox.ymax>{b[1]} AND bbox.ymin<{b[3]} AND ((subtype='road' AND class IN ('motorway','trunk','primary','secondary','tertiary')) OR len(road_flags)>0 OR subtype='rail')) TO 'raw/ov_roads.parquet' (FORMAT parquet, COMPRESSION zstd)""")
print(con.execute("select subtype,class,count(*) from 'raw/ov_roads.parquet' group by 1,2 order by 3 desc").fetchall())
print(con.execute("select road_flags,level_rules from 'raw/ov_roads.parquet' where len(road_flags)>0 limit 6").fetchall())
