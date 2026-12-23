# natural ground (beach, cliff, wood, scrub, marsh ...) of the Bay from Overture Maps
import duckdb,sys
con=duckdb.connect(); con.execute("LOAD httpfs; LOAD spatial; SET s3_region='us-west-2'; SET threads=4; SET memory_limit='2GB';")
R="s3://overturemaps-us-west-2/release/2026-11-18.0"; bb=(-122.72,37.46,-122.02,38.03)
b=f"bbox.xmax>{bb[0]} AND bbox.xmin<{bb[2]} AND bbox.ymax>{bb[1]} AND bbox.ymin<{bb[3]}"
con.execute(f"COPY (SELECT id,subtype,class,names.primary AS name, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=base/type=land/*') WHERE {b}) TO 'raw/ov_land.parquet' (FORMAT parquet, COMPRESSION zstd)")
print(con.execute("select subtype,class,count(*) from 'raw/ov_land.parquet' group by 1,2 order by 3 desc").fetchall())
