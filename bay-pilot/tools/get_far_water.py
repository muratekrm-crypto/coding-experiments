import common, duckdb
con=duckdb.connect()
con.execute("LOAD httpfs; LOAD spatial; SET s3_region='us-west-2'; SET threads=4;")
R="s3://overturemaps-us-west-2/release/2026-11-18.0"
b=(-123.95,36.58,-120.90,38.98)
con.execute(f"COPY (SELECT id,subtype,class,names.primary AS name, ST_AsWKB(geometry) AS wkb FROM read_parquet('{R}/theme=base/type=water/*') WHERE bbox.xmax>{b[0]} AND bbox.xmin<{b[2]} AND bbox.ymax>{b[1]} AND bbox.ymin<{b[3]} AND (subtype='ocean' OR ((bbox.xmax-bbox.xmin)>0.006 AND subtype IN ('lake','reservoir','water','river','canal','physical')))) TO 'raw/ov_water_far.parquet' (FORMAT parquet, COMPRESSION zstd)")
print(con.execute("select subtype,class,count(*) from 'raw/ov_water_far.parquet' group by 1,2 order by 3 desc").fetchall())
